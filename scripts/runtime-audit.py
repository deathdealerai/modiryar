#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
مدیریار — ممیزی زمان اجرا (Runtime audit)
=========================================
هر مسیر برنامه را در مرورگر واقعی باز می‌کند و این‌ها را ثبت می‌کند:
  • خطای کنسول (error) و استثناهای صفحه (pageerror)
  • درخواست‌های شبکهٔ ناموفق (>=400) و منابع خارجی (نقض آفلاین)
  • هشدارهای React (key/act/…)
  • زمان رندر و تعداد گره
سپس سناریوهای مرزی را اجرا می‌کند (فرم خالی، دادهٔ خراب در حافظه، آفلاین، …).

اجرا: python3 scripts/runtime-audit.py http://127.0.0.1:4190
"""
import json
import sys

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sys.exit('✗ playwright نصب نیست')

ROUTES = [
    ('tab/0', 'داشبورد'), ('tab/1', 'امور آموزشی'), ('tab/2', 'برنامه‌ریزی'),
    ('tab/3', 'امور مالی'), ('tab/4', 'تقویم'), ('People', 'دانش‌آموزان'),
    ('Attendance', 'حضور و غیاب'), ('FollowUp', 'پیگیری غیبت'), ('WeeklyReport', 'گزارش هفتگی'),
    ('Schedule', 'برنامه کلاسی'), ('Exams', 'برنامه امتحانی'), ('Documents', 'اسناد'),
    ('Meetings', 'جلسات'), ('Visits', 'بازدیدها'), ('Councils', 'شوراها'),
    ('Settings', 'تنظیمات'), ('Settings/appearance', 'ظاهر'), ('More', 'بیشتر'),
    ('About', 'درباره'), ('Activity', 'فعالیت‌ها'), ('Sida', 'سیدا'), ('Sms', 'پیامک'), ('Links', 'پیوندها'),
]

IGNORE_CONSOLE = (
    'Failed to load resource', 'favicon', 'ERR_INTERNET_DISCONNECTED',
    'Download the React DevTools', 'service worker',
)


def collect(page, base, route):
    errors, warns, failed, external = [], [], [], []
    page.on('console', lambda m: (
        errors.append(m.text) if m.type == 'error' and not any(s in m.text for s in IGNORE_CONSOLE) else
        warns.append(m.text) if m.type == 'warning' else None))
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('requestfailed', lambda r: failed.append(f'{r.method} {r.url[:90]}'))
    page.on('requestfinished', lambda r: (
        external.append(r.url[:90]) if not r.url.startswith(base) and not r.url.startswith('data:')
        and not r.url.startswith('blob:') and 'localhost' not in r.url and '127.0.0.1' not in r.url else None))
    page.goto('about:blank')
    page.goto(f'{base}#/{route}', wait_until='load', timeout=60000)
    page.wait_for_timeout(1200)
    info = page.evaluate("""() => ({
        text: (document.body.innerText || '').trim().length,
        nodes: document.querySelectorAll('*').length,
        overflowX: document.documentElement.scrollWidth > innerWidth + 1,
        title: (document.querySelector('h1,h2,[role=heading]')?.textContent || '').trim().slice(0, 40),
    })""")
    return {'route': route, 'errors': errors[:6], 'warns': warns[:4],
            'failed': failed[:4], 'external': external[:4], **info}


def main():
    base = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4190').rstrip('/')
    out = {'routes': [], 'edge': {}}
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--no-sandbox'])
        ctx = b.new_context(locale='fa-IR', viewport={'width': 390, 'height': 844})
        page = ctx.new_page()
        for route, title in ROUTES:
            r = collect(page, base, route)
            r['title_fa'] = title
            out['routes'].append(r)
            flag = '✗' if r['errors'] else ('⚠' if (r['failed'] or r['external'] or r['overflowX']) else '✓')
            print(f"{flag} {title:16} متن={r['text']:5} گره={r['nodes']:4} خارجی={len(r['external'])} ناموفق={len(r['failed'])} خطا={len(r['errors'])}")
            for e in r['errors'][:3]:
                print('     ‹', e[:160])

        # ---------- سناریوهای مرزی ----------
        page2 = ctx.new_page()
        # ۱) دادهٔ خراب در حافظه: باید بدون کرش بالا بیاید
        page2.goto(base, wait_until='load')
        page2.evaluate("""() => {
            localStorage.setItem('modiryar.students', '{{{ not json');
            localStorage.setItem('modiryar.classes', 'null');
            localStorage.setItem('modiryar.v1', '[]');
        }""")
        page2.goto(base + '#/People', wait_until='load')
        page2.wait_for_timeout(1500)
        crashed = False
        try:
            txt = page2.evaluate("() => (document.body.innerText||'').length")
            crashed = txt < 40
        except Exception:
            crashed = True
        out['edge']['corrupt_storage'] = {'crashed': crashed,
                                          'text': page2.evaluate("() => (document.body.innerText||'').length")}

        # ۲) آفلاین کامل: برنامه باید از کش/سرویس‌ورکر بالا بیاید
        page2.goto(base, wait_until='load')
        page2.wait_for_timeout(800)
        ctx.set_offline(True)
        page2.reload(wait_until='load')
        page2.wait_for_timeout(1500)
        out['edge']['offline_reload'] = {'text': page2.evaluate("() => (document.body.innerText||'').length"),
                                          'hasApp': page2.evaluate("() => !!document.querySelector('[role=button],a')")}
        ctx.set_offline(False)

        # ۳) دو تب هم‌زمان
        p3 = ctx.new_page()
        p3.goto(base + '#/People', wait_until='load')
        p3.wait_for_timeout(600)
        page2.goto(base + '#/People', wait_until='load')
        page2.wait_for_timeout(600)
        both = page2.evaluate("() => (document.body.innerText||'').length") > 100 and p3.evaluate("() => (document.body.innerText||'').length") > 100
        out['edge']['two_tabs'] = {'both_alive': both}

        b.close()

    bad = [r for r in out['routes'] if r['errors']]
    print('\n=== خلاصه ===')
    print('مسیرها:', len(out['routes']), '| با خطای کنسول:', len(bad))
    print('منابع خارجی:', sum(len(r['external']) for r in out['routes']),
          '| درخواست ناموفق:', sum(len(r['failed']) for r in out['routes']))
    print('سناریوی حافظهٔ خراب:', out['edge']['corrupt_storage'])
    print('سناریوی آفلاین:', out['edge']['offline_reload'])
    print('دو تب:', out['edge']['two_tabs'])
    json.dump(out, open('/tmp/runtime-audit.json', 'w'), ensure_ascii=False, indent=1)
    return 1 if bad or out['edge']['corrupt_storage']['crashed'] else 0


if __name__ == '__main__':
    sys.exit(main())
