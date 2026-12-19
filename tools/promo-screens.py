#!/usr/bin/env python3
"""گرفتن تصاویر تکمیلی از محیط واقعی اپ برای استوری‌های تبلیغی.

صفحه‌هایی که در مجموعهٔ اسکرین‌شات فروشگاه نیستند: جلسات با اولیا، شوراها، برنامهٔ کلاسی،
تقویم، و بخش پشتیبان‌گیری در تنظیمات.

اجرا:  python3 tools/promo-screens.py http://127.0.0.1:8123
"""
import os, re, sys, pathlib, datetime
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'store/promo/shots'
OUT.mkdir(parents=True, exist_ok=True)
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8123'

# همان دادهٔ نمایشی اسکرین‌شات‌های فروشگاه
src = (ROOT / 'tools/bazaar-screenshots.py').read_text(encoding='utf-8')
SEED = src.split('SEED = r"""', 1)[1].split('"""', 1)[0]

def div(a, b): return a // b
def to_jalali(gy, gm, gd):
    g_d_m = [0,31,59,90,120,151,181,212,243,273,304,334]
    jy = 0 if gy <= 1600 else 979
    gy -= 621 if gy <= 1600 else 1600
    gy2 = gy + 1 if gm > 2 else gy
    days = 365*gy + div(gy2+3,4) - div(gy2+99,100) + div(gy2+399,400) - 80 + gd + g_d_m[gm-1]
    jy += 33*div(days,12053); days %= 12053
    jy += 4*div(days,1461); days %= 1461
    if days > 365: jy += div(days-1,365); days = (days-1) % 365
    jm = 1+div(days,31) if days < 186 else 7+div(days-186,30)
    jd = 1 + (days % 31 if days < 186 else (days-186) % 30)
    return jy, jm, jd

TEHRAN = ZoneInfo('Asia/Tehran')
today = datetime.datetime.now(TEHRAN).date()
DATE = '%d-%02d-%02d' % to_jalali(today.year, today.month, today.day)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width':412,'height':915}, device_scale_factor=3,
                        locale='fa-IR', timezone_id='Asia/Tehran', is_mobile=True, has_touch=True)
    now_t = datetime.datetime.now(TEHRAN)
    shift_ms = int(((now_t.replace(hour=9, minute=15, second=0, microsecond=0)) - now_t).total_seconds() * 1000)
    ctx.add_init_script(
        '(() => { const s=%d; const R=Date; class D extends R { constructor(...a){ a.length? super(...a): super(R.now()+s); }'
        ' static now(){ return R.now()+s; } } D.parse=R.parse; D.UTC=R.UTC; window.Date=D;'
        ' try { localStorage.setItem("modiryar.install.dismissed","1"); } catch {} })();' % shift_ms)

    pg = ctx.new_page()
    pg.goto(BASE + '/#/tab/0', wait_until='networkidle'); pg.wait_for_timeout(3500)
    print('seed:', pg.evaluate(SEED, {'dateKey': DATE}))
    # دادهٔ بیشتر برای جلسات و مراجعات تا صفحه‌ها زنده‌تر دیده شوند
    pg.evaluate("""async ({ d }) => {
      const open = () => new Promise((res, rej) => { const r = indexedDB.open('modiryar', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const db = await open();
      const run = (m, fn) => new Promise((res, rej) => { const t = db.transaction('kv', m); const q = fn(t.objectStore('kv')); t.oncomplete = () => res(q ? q.result : undefined); t.onerror = () => rej(t.error); });
      const put = (k, v) => run('readwrite', (s) => s.put(JSON.stringify(v), k));
      const meetings = [
        { id: 'm1', parent: 'خانواده رضایی', student: 'علی رضایی', className: '۷/۱ الف', scope: 'student', date: d, time: '11:00', topic: 'پیشرفت تحصیلی', done: false },
        { id: 'm2', parent: 'خانواده کریمی', student: 'رضا کریمی', className: '۷/۱ الف', scope: 'student', date: d, time: '12:30', topic: 'غیبت‌های مکرر', done: false },
        { id: 'm3', parent: 'خانواده موسوی', student: 'طاها موسوی', className: '۷/۲ ب', scope: 'student', date: d, time: '09:30', topic: 'هماهنگی اردو', done: true },
      ];
      const visits = [
        { id: 'v1', name: 'آقای محمدی', reason: 'دریافت کارنامه', date: d, status: 'pending' },
        { id: 'v2', name: 'خانم احمدی', reason: 'پیگیری غیبت فرزند', date: d, status: 'pending' },
      ];
      await put('modiryar.v3.meetings', meetings);
      await put('modiryar.v3.visits', visits);
      return true;
    }""", {'d': DATE})
    pg.reload(wait_until='networkidle'); pg.wait_for_timeout(3000)
    pg.reload(wait_until='networkidle'); pg.wait_for_timeout(3500)

    def shot(name, url, scroll=0, wait=2200, click=None):
        pg.goto(BASE + url); pg.wait_for_timeout(wait)
        if click:
            try: pg.get_by_text(click, exact=True).first.click(force=True); pg.wait_for_timeout(1500)
            except Exception as e: print('  (کلیک نشد:', click, e, ')')
        if scroll:
            pg.mouse.move(206, 600)
            for dy in scroll: pg.mouse.wheel(0, dy); pg.wait_for_timeout(220)
            pg.wait_for_timeout(700)
        p_ = OUT / name
        pg.screenshot(path=str(p_))
        print('  ✓', name, round(p_.stat().st_size/1024), 'KB')

    shot('meetings.png', '/#/Meetings')
    shot('councils.png', '/#/Councils')
    shot('schedule.png', '/#/Schedule')
    shot('calendar.png', '/#/tab/4')
    shot('backup.png', '/#/Settings', scroll=[330, 330, 330, 330])
    shot('weekly.png', '/#/WeeklyReport')
    shot('visits.png', '/#/Visits')
    ctx.close(); b.close()
