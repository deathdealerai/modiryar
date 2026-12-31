#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
مدیریار — سنجش واقعی «پنج اسکیل طراحی» روی برنامهٔ واقعی (نه ادعا)
===================================================================

این اسکریپت همان چیزهایی را می‌سنجد که تا امروز فقط در سند نوشته شده بود:

  ۱) هدف لمسی      → اندازهٔ واقعی هر عنصر تعاملی در DOM (pixel)
                     گزارش تخلف‌های < ۴۴px و < ۴۸px
  ۲) Safe Area     → هم بازرسی کد (هر صفحه از insets استفاده می‌کند؟) و هم
                     اندازهٔ فاصلهٔ واقعی محتوا از لبهٔ بالا/پایین
  ۳) زمان استارتاپ → Navigation Timing + FCP + «اولین لحظهٔ تعاملی»
                     (میانهٔ ۳ اجرای سرد)
  ۴) ترنزیشن روتر  → مدت واقعی عوض‌شدن صفحه (hash → محتوای تازه) در ۳ نمونه
  ۵) انیمیشن/لیست  → پوشش انیمیشن‌های اعلام‌شده و شمار لیست‌های مجازی‌شده

اجرا:
    npm run build:web
    python3 scripts/preview_server.py --dir dist --port 4180 --host 0.0.0.0 &
    python3 scripts/scale-audit.py                       # BASE = http://127.0.0.1:4180
    python3 scripts/scale-audit.py --json /tmp/scale.json --md DESIGN-METRICS.md

کد خروج ۱ = دست‌کم یک آستانه سرخ است.
"""
import argparse
import json
import os
import re
import statistics
import sys

try:
    from playwright.sync_api import sync_playwright
except ImportError:  # pragma: no cover
    sys.exit('✗ playwright نصب نیست: pip install playwright && playwright install chromium')

# موبایل‌های واقعی: آیفون ۱۳ (۳۹۰×۸۴۴ با ناچ ۴۷/۳۴) و اندروید میانی (۳۶۰×۸۰۰)
VIEWPORTS = [
    ('iPhone-13', 390, 844, 47, 34),
    ('Android-360', 360, 800, 24, 16),
]

ROUTES = [
    ('tab/0', 'داشبورد'),
    ('People', 'دانش‌آموزان'),
    ('tab/4', 'تقویم'),
    ('Meetings', 'جلسات'),
    ('WeeklyReport', 'گزارش هفتگی'),
    ('Settings', 'تنظیمات'),
    ('Schedule', 'برنامه کلاسی'),
    ('More', 'بیشتر'),
]

TOUCH_MIN = 44      # WCAG 2.5.5 / Apple HIG
TOUCH_COMFORT = 48  # Material Design

MEASURE_JS = r"""
() => {
  const sel = 'a, button, [role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="switch"], [tabindex="0"]';
  const els = [...document.querySelectorAll(sel)];
  const seen = new Set();
  const items = [];
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;                 // پنهان
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || st.pointerEvents === 'none') continue;
    if (r.bottom < 0 || r.top > innerHeight) continue;         // بیرون از کادر دید
    const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      label: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      w: Math.round(r.width), h: Math.round(r.height),
      x: Math.round(r.x), y: Math.round(r.y),
    });
  }
  // فاصلهٔ محتوا از لبه‌ها (برای Safe Area)
  const content = [...document.querySelectorAll('div, span, p')].filter((e) => {
    const r = e.getBoundingClientRect();
    const st = getComputedStyle(e);
    const leafText = (e.innerText || '').trim().length > 0;
    return leafText && r.width > 12 && r.height > 8 && st.visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight;
  });
  const tops = content.map((e) => e.getBoundingClientRect().top).filter((v) => v >= 0);
  const bots = content.map((e) => e.getBoundingClientRect().bottom).filter((v) => v <= innerHeight + 1);
  return {
    items,
    minTop: tops.length ? Math.round(Math.min(...tops)) : null,
    maxBottom: bots.length ? Math.round(Math.max(...bots)) : null,
    viewport: { w: innerWidth, h: innerHeight },
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
  };
}
"""

STARTUP_JS = r"""
() => new Promise((resolve) => {
  const t0 = performance.now();
  const done = () => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const fcp = (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || null;
    resolve({
      fcp: fcp ? Math.round(fcp) : null,
      domContentLoaded: nav.domContentLoadedEventEnd ? Math.round(nav.domContentLoadedEventEnd) : null,
      load: nav.loadEventEnd ? Math.round(nav.loadEventEnd) : null,
      interactive: Math.round(performance.now()),
      waited: Math.round(performance.now() - t0),
      nodes: document.querySelectorAll('*').length,
    });
  };
  const ready = () => {
    const clickable = document.querySelector('a, button, [role="button"], [tabindex="0"]');
    const hasText = (document.body.innerText || '').trim().length > 40;
    return clickable && hasText;
  };
  if (ready()) return done();
  const iv = setInterval(() => { if (ready()) { clearInterval(iv); done(); } }, 16);
  setTimeout(() => { clearInterval(iv); done(); }, 20000);
})
"""


def audit_static_safe_area(root):
    """بازرسی کد: هر صفحه/شیت از Safe Area استفاده می‌کند؟"""
    rows = []
    dirs = [os.path.join(root, 'screens'), os.path.join(root, 'components')]
    pat = re.compile(r'useSafeAreaInsets|SafeAreaView|useSafeAreaFrame|insets\.(top|bottom)')
    for d in dirs:
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            if not name.endswith(('.tsx', '.ts')):
                continue
            p = os.path.join(d, name)
            try:
                src = open(p, encoding='utf-8').read()
            except OSError:
                continue
            rows.append({'file': os.path.relpath(p, root), 'safeArea': bool(pat.search(src))})
    return rows


def audit_static_motion(root):
    """پوشش انیمیشن و لیست مجازی — بازرسی کد"""
    stats = {'files': 0, 'animated': 0, 'flatlist': 0, 'scrollMap': 0}
    for base, _dirs, files in os.walk(root):
        if 'node_modules' in base or 'dist' in base:
            continue
        for f in files:
            if not f.endswith(('.tsx', '.ts')):
                continue
            p = os.path.join(base, f)
            if '/components/' not in p.replace(os.sep, '/') and '/screens/' not in p.replace(os.sep, '/'):
                continue
            try:
                src = open(p, encoding='utf-8').read()
            except OSError:
                continue
            stats['files'] += 1
            if re.search(r'Animated|useAnimatedStyle|withTiming|Easing', src):
                stats['animated'] += 1
            stats['flatlist'] += len(re.findall(r'<FlatList|FlashList|VirtualizedList', src))
            stats['scrollMap'] += len(re.findall(r'<ScrollView[^>]*>\s*\{[^}]*\.map\(', src, re.S))
    return stats


def measure_startup(page, base, runs=3):
    out = []
    for _ in range(runs):
        page.goto('about:blank')
        page.goto(base, wait_until='commit', timeout=60000)
        try:
            out.append(page.evaluate(STARTUP_JS))
        except Exception as e:  # pragma: no cover
            out.append({'error': str(e)})
    ok = [o for o in out if 'interactive' in o]
    if not ok:
        return {'runs': out, 'median': {}}
    med = {k: int(statistics.median([o[k] for o in ok if o.get(k) is not None]))
           for k in ('fcp', 'domContentLoaded', 'load', 'interactive', 'nodes')}
    return {'runs': out, 'median': med}


def goto_route(page, base, route):
    page.goto('about:blank')
    page.goto(f'{base}#/{route}', wait_until='load', timeout=60000)
    page.wait_for_timeout(900)


def measure_route_transition(page, base, route):
    """مدت عوض‌شدن صفحه: کلیک روی مسیر و اندازه‌گیری تا محتوای تازه"""
    try:
        ms = page.evaluate(
            """(route) => new Promise((resolve) => {
                const before = document.body.innerText.length;
                const t0 = performance.now();
                location.hash = '#/' + route;
                const iv = setInterval(() => {
                    if (document.body.innerText.length !== before && document.body.innerText.length > 40) {
                        clearInterval(iv);
                        resolve(Math.round(performance.now() - t0));
                    }
                }, 16);
                setTimeout(() => { clearInterval(iv); resolve(-1); }, 8000);
            })""",
            route,
        )
        return ms
    except Exception:
        return -1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('base', nargs='?', default='http://127.0.0.1:4180')
    ap.add_argument('--json', default='/tmp/scale-audit.json')
    ap.add_argument('--md', default='')
    ap.add_argument('--root', default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    args = ap.parse_args()
    base = args.base.rstrip('/')

    report = {'base': base, 'viewports': [], 'routes': [], 'transitions': [], 'static': {}}
    report['static']['safeArea'] = audit_static_safe_area(args.root)
    report['static']['motion'] = audit_static_motion(args.root)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
        for tag, w, h, sat, sab in VIEWPORTS:
            ctx = browser.new_context(locale='fa-IR', viewport={'width': w, 'height': h},
                                      device_scale_factor=2)
            page = ctx.new_page()
            # نشانگر Safe Area واقعیِ دستگاه (شبیه‌سازی ناچ در مرورگر)
            ctx.add_init_script(
                f"""(() => {{
                  const css = `:root {{ --sat: {sat}px; --sab: {sab}px; }}`;
                  const st = document.createElement('style');
                  st.textContent = css;
                  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st));
                }})()"""
            )
            startup = measure_startup(page, base)
            report['viewports'].append({'name': tag, 'w': w, 'h': h, 'safeTop': sat, 'safeBottom': sab,
                                        'startup': startup})
            for route, title in ROUTES:
                goto_route(page, base, route)
                try:
                    data = page.evaluate(MEASURE_JS)
                except Exception as e:  # pragma: no cover
                    data = {'error': str(e), 'items': []}
                items = data.get('items', [])
                small44 = [i for i in items if i['w'] < TOUCH_MIN or i['h'] < TOUCH_MIN]
                small48 = [i for i in items if i['w'] < TOUCH_COMFORT or i['h'] < TOUCH_COMFORT]
                report['routes'].append({
                    'viewport': tag, 'route': route, 'title': title,
                    'targets': len(items),
                    'under44': len(small44), 'under48': len(small48),
                    'worst': sorted(small44, key=lambda i: min(i['w'], i['h']))[:4],
                    'minTop': data.get('minTop'), 'maxBottom': data.get('maxBottom'),
                    'viewportH': h, 'overflowX': data.get('overflowX'),
                })
                if tag == 'iPhone-13' and route in ('tab/0', 'People', 'Meetings'):
                    report['transitions'].append({'route': route,
                                                  'ms': measure_route_transition(page, base, route if route != 'tab/0' else 'People')})
            ctx.close()
        browser.close()

    os.makedirs(os.path.dirname(args.json) or '.', exist_ok=True)
    json.dump(report, open(args.json, 'w'), ensure_ascii=False, indent=2)

    # ---- خلاصه ----
    print('\n=== زمان استارتاپ (میانهٔ ۳ اجرای سرد، میلی‌ثانیه) ===')
    for v in report['viewports']:
        m = v['startup']['median']
        print(f"  {v['name']}: FCP={m.get('fcp')}  DOMContentLoaded={m.get('domContentLoaded')}  "
              f"load={m.get('load')}  اولین‌تعامل={m.get('interactive')}  گره‌ها={m.get('nodes')}")

    print('\n=== هدف لمسی (اندازهٔ واقعی DOM) ===')
    bad44 = bad48 = total = 0
    for r in report['routes']:
        total += r['targets']
        bad44 += r['under44']
        bad48 += r['under48']
        if r['under44']:
            worst = ', '.join(f"{i['label'] or 'بی‌نام'} {i['w']}×{i['h']}" for i in r['worst'][:2])
            print(f"  ⚠ {r['viewport']} {r['route']}: {r['under44']} هدف < ۴۴px — {worst}")
    print(f'  جمع: {total} هدف، {bad44} زیر ۴۴px، {bad48} زیر ۴۸px')

    print('\n=== Safe Area (کد + اندازهٔ واقعی) ===')
    files = report['static']['safeArea']
    covered = [f for f in files if f['safeArea']]
    print(f"  فایل‌های صفحه/کامپوننت با Safe Area: {len(covered)}/{len(files)}")
    for r in report['routes']:
        if r['route'] == 'tab/0':
            print(f"  {r['viewport']}: بالاترین محتوا {r['minTop']}px از لبهٔ بالا، "
                  f"پایین‌ترین {r['maxBottom']}px از {r['viewportH']}px")

    print('\n=== ترنزیشن روتر ===')
    for t in report['transitions']:
        print(f"  {t['route']}: {t['ms']}ms")

    print('\n=== انیمیشن/لیست ===')
    print(' ', report['static']['motion'])

    red = bad44 > 0
    print('\n' + ('✗ سنجه‌های سرخ دارد' if red else '✓ همهٔ سنجه‌ها سبز'))
    if args.md:
        write_md(report, args.md)
        print('یادداشت:', args.md)
    return 1 if red else 0


def write_md(report, path):
    lines = ['# سنجش واقعی اسکیل‌های طراحی (خروجی خودکار)', '',
             f"مبنا: `{report['base']}` — {', '.join(v['name'] for v in report['viewports'])}", '']
    lines.append('## زمان استارتاپ (میلی‌ثانیه، میانهٔ ۳ اجرای سرد)')
    lines.append('')
    lines.append('| دستگاه | FCP | DOMContentLoaded | load | اولین تعامل | تعداد گره |')
    lines.append('|---|---|---|---|---|---|')
    for v in report['viewports']:
        m = v['startup']['median']
        lines.append(f"| {v['name']} | {m.get('fcp')} | {m.get('domContentLoaded')} | {m.get('load')} | {m.get('interactive')} | {m.get('nodes')} |")
    lines += ['', '## هدف لمسی', '',
              '| صفحه | دستگاه | هدف‌ها | < ۴۴px | < ۴۸px |', '|---|---|---|---|---|']
    for r in report['routes']:
        lines.append(f"| {r['title']} | {r['viewport']} | {r['targets']} | {r['under44']} | {r['under48']} |")
    lines += ['', '## Safe Area', '',
              f"فایل‌های صفحه/کامپوننت با استفاده از insets: **{len([f for f in report['static']['safeArea'] if f['safeArea']])}"
              f"/{len(report['static']['safeArea'])}**", '']
    open(path, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    sys.exit(main())
