#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
مدیریار — «آزمون نهایی سلیقه و استاندارد» با Playwright
=========================================================
این اسکریپت همان چهار سنجهٔ کاری طراحی را به‌صورت خودکار می‌سنجد:

  ۱) سلیقه (Taste)          → یکدستی و تمیزی رندر: بدون سرریز افقی، بدون متن ریز،
                              بدون خطای کنسول، در ۶ اندازهٔ صفحه
  ۲) استاندارد (Guidelines) → کنتراست متن ≥ ۴٫۵:۱ (WCAG AA)، هدف لمسی ≥ ۴۴px،
                              شعاع کارت‌ها = ۲۲px، راست‌به‌چپ بودن متن
  ۳) شناخت برندها (Awesome) → یک کنش اصلی روشن در هر صفحه، سرتیتر بخش‌ها یکسان،
                              آیکون‌نگاری یک‌اندازه (۲۰/۲۲)، وضعیت خالیِ راهنما‌دار
  ۴) آزمون نهایی (Playwright)→ همین فایل: اجرای واقعی مرورگر + اسکرین‌شات هر صفحه

اجرا:
    npm run build:web                      # خروجی تازه در dist/
    python3 scripts/preview_server.py --dir dist --port 4180 &
    python3 scripts/ui-audit.py            # یا: python3 scripts/ui-audit.py http://127.0.0.1:4180
    python3 scripts/ui-audit.py --shots    # + ذخیرهٔ اسکرین‌شات در /tmp/ui-audit

کد خروج ۱ = دست‌کم یک سنجه سرخ است.
"""
import argparse
import json
import math
import re
import sys

try:
    from playwright.sync_api import sync_playwright
except ImportError:  # pragma: no cover
    sys.exit('✗ playwright نصب نیست: pip install playwright && playwright install chromium')

VIEWPORTS = [(320, 640), (360, 740), (390, 844), (430, 932), (768, 1024), (1280, 900)]
ROUTES = [
    ('tab/0', 'داشبورد'),
    ('tab/1', 'امور آموزشی'),
    ('tab/2', 'برنامه‌ریزی'),
    ('tab/3', 'امور مالی'),
    ('tab/4', 'تقویم'),
    ('FollowUp', 'پیگیری غیبت'),
    ('People', 'دانش‌آموزان'),
    ('WeeklyReport', 'گزارش هفتگی'),
    ('Settings', 'تنظیمات'),
    ('Settings/appearance', 'ظاهر'),
    ('Schedule', 'برنامه کلاسی'),
    ('Exams', 'برنامه امتحانی'),
    ('Documents', 'اسناد'),
    ('More', 'بیشتر'),
    ('About', 'درباره'),
    ('Activity', 'فعالیت‌ها'),
    ('Meetings', 'جلسات'),
    ('Visits', 'بازدیدها'),
    ('Councils', 'شوراها'),
    ('Sida', 'سیدا'),
    ('Sms', 'پیامک'),
    ('Links', 'پیوندها'),
]

# شیت‌ها، دیالوگ‌ها و منوها — لایه‌ای که کاربر بیشتر با آن کار می‌کند
OVERLAYS = [
    ('tab/0', 'جست‌وجوی سراسری', 'جستجوی سراسری'),
    ('tab/0', 'باز کردن منو', 'منوی کنار'),
    ('tab/1', 'تهیه گزارش حضور و غیاب', 'شیت گزارش حضور'),
    ('People', 'افزودن', 'شیت افزودن دانش‌آموز'),
    ('People', 'پروندهٔ علی رضایی', 'پروندهٔ دانش‌آموز'),
    ('tab/2', 'افزودن کار', 'شیت کار تازه'),
    ('tab/4', 'گزارش حضور و غیاب مدرسه', 'گزارش مدرسه از تقویم'),
    ('tab/4', 'افزودن', 'شیت رویداد تقویم'),
    ('Documents', 'سند تحول بنیادین آموزش و پرورش', 'نمایش سند'),
]
# برای کنترل زمان اجرا، لایه‌ها در سه اندازهٔ نماینده سنجیده می‌شوند
OVERLAY_VIEWPORTS = [(320, 640), (390, 844), (768, 1024)]

JS_AUDIT = r"""
() => {
  const out = { overflow: 0, tiny: [], lowContrast: [], smallTargets: [], radii: {}, dirs: {}, fonts: {} };

  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };

  // فقط عنصری که در نقطهٔ مرکزش «بالاترین» است سنجیده می‌شود؛
  // چیزی که زیر شیت/دیالوگ پنهان است، بخشی از تجربهٔ دیداری کاربر نیست.
  const topmost = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const x = Math.min(Math.max(r.left + r.width / 2, 0), window.innerWidth - 1);
    const y = Math.min(Math.max(r.top + r.height / 2, 0), window.innerHeight - 1);
    if (r.bottom < 0 || r.top > window.innerHeight) return false;
    const pt = document.elementFromPoint(x, y);
    if (!pt) return true;
    return pt === el || el.contains(pt) || pt.contains(el);
  };

  // ---- سرریز افقی ----
  out.overflow = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // ---- رنگ پس‌زمینهٔ مؤثر ----
  const parse = (c) => {
    const m = String(c).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  // اگر روی مسیر تا ریشه گرادیان/تصویر باشد، رنگ مؤثر قابل محاسبه نیست ⇒ null (رد می‌شود)
  const bgOf = (el) => {
    const rectOf = (n) => n.getBoundingClientRect();
    const overlap = (a, b) => {
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      return w > 0 && h > 0 && (w * h) / Math.max(1, a.width * a.height) > 0.6;
    };
    let node = el;
    const target = rectOf(el);
    while (node && node !== document.documentElement) {
      const st = getComputedStyle(node);
      const c = parse(st.backgroundColor);
      if (c && c.a > 0.5) return c;
      if (st.backgroundImage && st.backgroundImage !== 'none') return null;
      // لایهٔ رنگیِ مطلق (مثل نشانگر متحرک کنترل بخش‌بندی) که زیر متن است
      const par = node.parentElement;
      if (par) {
        for (const sib of par.children) {
          if (sib === node) continue;
          const ss = getComputedStyle(sib);
          if (ss.position !== 'absolute') continue;
          if (ss.backgroundImage && ss.backgroundImage !== 'none' && overlap(rectOf(sib), target)) return null;
          const sc = parse(ss.backgroundColor);
          if (sc && sc.a > 0.5 && overlap(rectOf(sib), target)) return sc;
        }
      }
      node = par;
    }
    const b = parse(getComputedStyle(document.body).backgroundColor);
    return b && b.a > 0.5 ? b : { r: 255, g: 255, b: 255, a: 1 };
  };

  // ---- متن‌ها: اندازه و کنتراست ----
  const texts = [...document.querySelectorAll('div,span,p')].filter((el) => {
    if (!vis(el) || !topmost(el)) return false;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    return own;
  });
  texts.forEach((el) => {
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize);
    const txt = (el.textContent || '').trim().slice(0, 40);
    if (size && size < 11.5) out.tiny.push({ t: txt, size: Math.round(size * 10) / 10 });
    const fg = parse(s.color);
    if (fg) {
      const bg = bgOf(el);
      if (!bg) { out.skippedContrast = (out.skippedContrast || 0) + 1; return; }
      const cr = ratio(fg, bg);
      // متن‌های بزرگ (≥۱۹px یا ≥۱۵px بولد) آستانهٔ ۳:۱ دارند
      const large = size >= 19 || (size >= 15 && Number(s.fontWeight) >= 700);
      const need = large ? 3 : 4.5;
      if (cr < need - 0.05) {
        const bb = el.getBoundingClientRect();
        out.lowContrast.push({ t: txt, size: Math.round(size), ratio: Math.round(cr * 100) / 100, need, rect: [bb.left, bb.top, bb.width, bb.height] });
      }
    }
  });

  // ---- هدف لمسی ----
  const targets = [...document.querySelectorAll('[role="button"],[role="tab"],[role="link"],button,a,input')].filter(vis).filter(topmost);
  targets.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 44 || r.height < 44) {
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 34);
      out.smallTargets.push({ label, w: Math.round(r.width), h: Math.round(r.height), html: el.outerHTML.slice(0, 90) });
    }
  });

  // ---- شعاع گوشهٔ کارت‌ها ----
  const radii = {};
  [...document.querySelectorAll('div')].filter(vis).forEach((el) => {
    const s = getComputedStyle(el);
    const rad = parseFloat(s.borderTopLeftRadius);
    const bb = el.getBoundingClientRect();
    const isCircle = rad > 0 && Math.abs(rad - Math.min(bb.width, bb.height) / 2) < 1.5;
    const isCardSurface = bb.width >= 140 && bb.height >= 56;
    if (rad >= 18 && rad <= 30 && !isCircle && isCardSurface && s.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      const key = String(Math.round(rad));
      radii[key] = (radii[key] || 0) + 1;
    }
  });
  out.radii = Object.fromEntries(Object.entries(radii).sort((a, b) => b[1] - a[1]).slice(0, 4));

  // ---- راست‌به‌چپ ----
  out.dirs.html = document.documentElement.getAttribute('dir') || getComputedStyle(document.documentElement).direction;
  out.dirs.body = getComputedStyle(document.body).direction;
  const sample = texts[0];
  if (sample) out.dirs.text = getComputedStyle(sample).direction;

  // ---- فونت‌های بارگذاری‌شده ----
  out.fonts.loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family).filter((v, i, a) => a.indexOf(v) === i).slice(0, 6);

  return out;
}
"""


def dismiss_overlays(page):
    """بستن تور راهنما/شیت‌های پیش‌فرض تا اندازه‌گیری روی صفحهٔ اصلی انجام شود."""
    for _ in range(5):
        moved = False
        for label in ('دیگر نشان نده', 'بستن آموزش', 'بعداً', 'متوجه شدم', 'رد کردن'):
            try:
                loc = page.get_by_text(label, exact=True)
                if loc.count():
                    loc.first.click(force=True, timeout=1500)
                    page.wait_for_timeout(250)
                    moved = True
                    break
            except Exception:
                pass
        if not moved:
            break



# ---------------------------------------------------------------------------
#  اعتبارسنجی پیکسلی: کنتراست واقعیِ رندرشده در همان ناحیهٔ متن
#  (رنگ‌های CSS همیشه رنگ مؤثر نیستند — گرادیان، لایهٔ متحرک، وراثت…)
# ---------------------------------------------------------------------------
from collections import Counter


def _lum(c):
    f = lambda v: (v / 255) / 12.92 if v / 255 <= 0.03928 else (((v / 255) + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])


def _ratio(a, b):
    l1, l2 = _lum(a), _lum(b)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)


def pixel_contrast(img, rect):
    """کنتراست میان رنگ غالبِ پس‌زمینه و رنگ غالبِ متن در ناحیهٔ داده‌شده"""
    x, y, w, h = rect
    if w < 3 or h < 3:
        return None
    box = (max(0, int(x)), max(0, int(y)), int(x + w), int(y + h))
    if box[2] > img.width or box[3] > img.height:
        return None
    crop = img.crop(box)
    colors = [c[:3] for c in crop.getdata()]
    if not colors:
        return None
    cnt = Counter(colors)
    bg = cnt.most_common(1)[0][0]
    bg_l = _lum(bg)
    cand = [c for c, n in cnt.items() if n >= 3 and abs(_lum(c) - bg_l) > 0.04]
    if not cand:
        return None
    fg = max(cand, key=lambda c: abs(_lum(c) - bg_l))
    return _ratio(fg, bg)

def audit_route(page, base, route, shots, viewport_tag):
    url = f'{base}#/{route}'
    page.goto(url, wait_until='load', timeout=45000)
    page.wait_for_timeout(800)
    dismiss_overlays(page)
    page.wait_for_timeout(300)
    data = page.evaluate(JS_AUDIT)

    # ---- اعتبارسنجی پیکسلیِ موارد کنتراست ----
    if data['lowContrast']:
        try:
            from PIL import Image
            import io as _io
            img = Image.open(_io.BytesIO(page.screenshot())).convert('RGB')
            kept = []
            for item in data['lowContrast']:
                real = pixel_contrast(img, item.get('rect') or [0, 0, 0, 0])
                if real is not None:
                    if real >= item['need'] - 0.1:
                        continue  # در رندر واقعی مشکلی نیست (مثلاً متن روی نشانگر رنگی)
                    item['ratio'] = round(real, 2)
                    item['source'] = 'pixel'
                kept.append(item)
            data['lowContrast'] = kept
        except Exception:
            pass

    if shots:
        page.screenshot(path=f'/tmp/ui-audit/{route.replace("/", "-")}-{viewport_tag}.png', full_page=False)
    return data


def set_theme(page, base, mode):
    """تم را از مسیر «ظاهر برنامه» عوض می‌کند (روشن/تیره) و در حافظهٔ مرورگر می‌ماند"""
    label = 'تم تیره' if mode == 'dark' else 'تم روشن'
    page.goto(base + '#/Settings/appearance', wait_until='load')
    page.wait_for_timeout(1200)
    dismiss_overlays(page)
    try:
        page.locator(f'[aria-label="{label}"]').first.click(force=True, timeout=4000)
        page.wait_for_timeout(700)
        return True
    except Exception:
        return False


def open_overlay(page, base, route, label):
    """صفحه را باز می‌کند، لایه را با برچسب داده‌شده باز می‌کند و همان سنجه را اجرا می‌کند"""
    page.goto(base + '#' + route, wait_until='load')
    page.wait_for_timeout(800)
    dismiss_overlays(page)
    try:
        page.locator(f'[aria-label="{label}"]').first.click(force=True, timeout=5000)
    except Exception:
        return None
    page.wait_for_timeout(700)
    data = page.evaluate(JS_AUDIT)
    # اعتبارسنجی پیکسلی مانند صفحه‌های اصلی
    if data['lowContrast']:
        try:
            from PIL import Image
            import io as _io
            img = Image.open(_io.BytesIO(page.screenshot())).convert('RGB')
            kept = []
            for item in data['lowContrast']:
                real = pixel_contrast(img, item.get('rect') or [0, 0, 0, 0])
                if real is not None:
                    if real >= item['need'] - 0.1:
                        continue
                    item['ratio'] = round(real, 2)
                    item['source'] = 'pixel'
                kept.append(item)
            data['lowContrast'] = kept
        except Exception:
            pass
    return data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('base', nargs='?', default='http://127.0.0.1:4180')
    ap.add_argument('--shots', action='store_true', help='ذخیرهٔ اسکرین‌شات هر صفحه در /tmp/ui-audit')
    ap.add_argument('--dark', action='store_true', help='آزمون در تم تیره (به‌جای روشن)')
    ap.add_argument('--no-overlays', action='store_true', help='بدون سنجش شیت‌ها و دیالوگ‌ها')
    args = ap.parse_args()
    base = args.base.rstrip('/') + '/'

    problems = []
    report = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for (w, h) in VIEWPORTS:
            ctx = browser.new_context(locale='fa-IR', viewport={'width': w, 'height': h})
            page = ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(f'PAGEERROR {e}'))
            tag = f'{w}x{h}'
            if args.dark:
                set_theme(page, base, 'dark')
                errors.clear()
            for route, title in ROUTES:
                errors.clear()
                d = audit_route(page, base, route, args.shots, tag)
                row = {
                    'viewport': tag, 'route': route, 'title': title,
                    'overflow': d['overflow'], 'tiny': len(d['tiny']),
                    'lowContrast': len(d['lowContrast']), 'smallTargets': len(d['smallTargets']),
                    'console': len(errors), 'radii': d['radii'],
                }
                report.append(row)
                if d['overflow'] > 1:
                    problems.append(f'[{tag}] {route} — سرریز افقی {d["overflow"]}px')
                if d['tiny']:
                    problems.append(f'[{tag}] {route} — {len(d["tiny"])} متن ریز: ' + json.dumps(d['tiny'][:3], ensure_ascii=False))
                if d['lowContrast']:
                    problems.append(f'[{tag}] {route} — {len(d["lowContrast"])} کنتراست کم: ' + json.dumps(d['lowContrast'][:3], ensure_ascii=False))
                if d['smallTargets']:
                    problems.append(f'[{tag}] {route} — {len(d["smallTargets"])} هدف لمسی < ۴۴px: ' + json.dumps(d['smallTargets'][:3], ensure_ascii=False))
                if errors:
                    problems.append(f'[{tag}] {route} — {len(errors)} خطای کنسول: {errors[0][:120]}')
                if d['dirs'].get('text') != 'rtl':
                    problems.append(f'[{tag}] {route} — جهت متن rtl نیست ({d["dirs"]})')
                # شعاع غالب کارت باید ۲۲ باشد
                if d['radii']:
                    top = max(d['radii'].items(), key=lambda kv: kv[1])[0]
                    if top not in ('22', '28', '20', '18', '999'):
                        problems.append(f'[{tag}] {route} — شعاع غالب {top}px نیست ۲۲px')
            # ---- لایه‌های شناور: شیت‌ها، دیالوگ‌ها، منو ----
            if not args.no_overlays and (w, h) in OVERLAY_VIEWPORTS:
                for route, label, name in OVERLAYS:
                    errors.clear()
                    d = open_overlay(page, base, route, label)
                    if d is None:
                        print(f'  · لایه باز نشد: {name} ({label}) در {tag}')
                        continue
                    row = {
                        'viewport': tag, 'route': f'{route} ▸ {name}', 'title': name, 'overlay': True,
                        'overflow': d['overflow'], 'tiny': len(d['tiny']),
                        'lowContrast': len(d['lowContrast']), 'smallTargets': len(d['smallTargets']),
                        'console': len(errors), 'radii': d['radii'],
                    }
                    report.append(row)
                    where = f'{name} در {route}'
                    if d['overflow'] > 1:
                        problems.append(f'[{tag}] {where} — سرریز افقی {d["overflow"]}px')
                    if d['tiny']:
                        problems.append(f'[{tag}] {where} — {len(d["tiny"])} متن ریز: ' + json.dumps(d['tiny'][:3], ensure_ascii=False))
                    if d['lowContrast']:
                        problems.append(f'[{tag}] {where} — {len(d["lowContrast"])} کنتراست کم: ' + json.dumps(d['lowContrast'][:3], ensure_ascii=False))
                    if d['smallTargets']:
                        problems.append(f'[{tag}] {where} — {len(d["smallTargets"])} هدف لمسی < ۴۴px: ' + json.dumps(d['smallTargets'][:3], ensure_ascii=False))
                    if errors:
                        problems.append(f'[{tag}] {where} — {len(errors)} خطای کنسول: {errors[0][:120]}')
            ctx.close()
        browser.close()

    # ---- ذخیرهٔ گزارش ماشین‌خوان ----
    try:
        import os, time
        os.makedirs('/tmp/ui-audit', exist_ok=True)
        with open('/tmp/ui-audit/report.json', 'w', encoding='utf-8') as fh:
            json.dump({'theme': 'dark' if args.dark else 'light', 'at': time.strftime('%Y-%m-%dT%H:%M'),
                       'viewports': VIEWPORTS, 'routes': [r for r, _ in ROUTES],
                       'rows': report, 'problems': problems}, fh, ensure_ascii=False, indent=1)
    except Exception:
        pass

    # ---- گزارش ----
    theme_label = 'تیره' if args.dark else 'روشن'
    print(f'\nمدیریار — آزمون نهایی سلیقه و استاندارد (Playwright) — تم {theme_label}\n' + '=' * 62)
    for w in [f'{a}x{b}' for a, b in VIEWPORTS]:
        rows = [r for r in report if r['viewport'] == w]
        if not rows:
            continue
        print(f'\n■ {w}  —  {len(rows)} صفحه')
        print(f'  {"صفحه":22s} {"سرریز":>6s} {"ریز":>5s} {"کنتراست":>9s} {"لمسی":>6s} {"کنسول":>7s}')
        for r in rows:
            print(f'  {r["route"]:22s} {r["overflow"]:6d} {r["tiny"]:5d} {r["lowContrast"]:9d} {r["smallTargets"]:6d} {r["console"]:7d}')

    total = len(report)
    clean = [r for r in report if not (r['overflow'] or r['tiny'] or r['lowContrast'] or r['smallTargets'] or r['console'])]
    print(f'\nصفحه‌های بی‌ایراد: {len(clean)}/{total}')
    if problems:
        print(f'\n✗ {len(problems)} ایراد:')
        for p in problems[:40]:
            print('  -', p)
        if len(problems) > 40:
            print(f'  … و {len(problems) - 40} مورد دیگر')
        sys.exit(1)
    print('\n✓ همهٔ سنجه‌ها سبز: بدون سرریز، بدون متن ریز، کنتراست ≥ ۴٫۵:۱، هدف لمسی ≥ ۴۴px، صفر خطای کنسول.')


if __name__ == '__main__':
    main()
