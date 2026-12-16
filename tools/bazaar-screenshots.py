#!/usr/bin/env python3
"""ساخت ۱۰ اسکرین‌شات واقعی از محیط وبِ مدیریار برای پیشخان کافه‌بازار.

اجرا:
    npm run build:web
    (cd dist && python3 -m http.server 8123 --bind 0.0.0.0 &)
    python3 tools/bazaar-screenshots.py http://127.0.0.1:8123

دادهٔ نمایشی: مدرسهٔ «دبیرستان شریعتی» با مدیر «مهدی همتی علمدارلو»؛ حضور و غیاب ترکیبی،
چک‌لیست بهداشت با تیک/ضربدر/خالی و ۸ کار در پلنر. داده در IndexedDB نوشته می‌شود
(همان ذخیره‌سازی واقعی نسخهٔ وب)، بنابراین تصاویر از محیط واقعی برنامه‌اند نه ماکت.
"""
import os, sys, json, datetime, zipfile, shutil
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8123'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'store', 'bazaar', 'screenshots-1.2.0')
os.makedirs(OUT, exist_ok=True)

def div(a, b): return a // b

def to_jalali(gy, gm, gd):
    g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    if gy <= 1600:
        jy = 0; gy -= 621
    else:
        jy = 979; gy -= 1600
    gy2 = gy + 1 if gm > 2 else gy
    days = 365*gy + div(gy2+3, 4) - div(gy2+99, 100) + div(gy2+399, 400) - 80 + gd + g_d_m[gm-1]
    jy += 33*div(days, 12053); days %= 12053
    jy += 4*div(days, 1461); days %= 1461
    if days > 365:
        jy += div(days-1, 365); days = (days-1) % 365
    jm = 1+div(days, 31) if days < 186 else 7+div(days-186, 30)
    jd = 1 + (days % 31 if days < 186 else (days-186) % 30)
    return jy, jm, jd

from zoneinfo import ZoneInfo
TEHRAN = ZoneInfo('Asia/Tehran')
today = datetime.datetime.now(TEHRAN).date()
jy, jm, jd = to_jalali(today.year, today.month, today.day)
DATE = f"{jy}-{jm:02d}-{jd:02d}"
print('کلید روز شمسی:', DATE)

SEED = r"""
async ({ dateKey }) => {
  // ذخیره‌سازی وبِ مدیریار روی IndexedDB است (db: modiryar / store: kv / مقدار: رشتهٔ JSON)
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open('modiryar', 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const db = await open();
  const run = (mode, fn) => new Promise((res, rej) => {
    const t = db.transaction('kv', mode);
    const rq = fn(t.objectStore('kv'));
    t.oncomplete = () => res(rq ? rq.result : undefined);
    t.onerror = () => rej(t.error || rq.error);
  });
  const get = async (k) => { const v = await run('readonly', (s) => s.get(k)); try { return v ? JSON.parse(v) : null; } catch { return null; } };
  const put = (k, v) => run('readwrite', (s) => s.put(JSON.stringify(v), k));

  const log = {};

  // ۰) بستن آموزش خوش‌آمدگویی
  await put('modiryar.tour.v1', { done: true, at: Date.now() });

  // ۱) مشخصات مدرسه و مدیر (فرضی — برای اسکرین‌شات بازار)
  const prof = (await get('modiryar.v3.profile')) || {};
  await put('modiryar.v3.profile', Object.assign({}, prof, {
    manager: 'مهدی همتی علمدارلو',
    school: 'دبیرستان شریعتی',
    level: 'دوره اول متوسطه',
    gender: 'male',
    avatarId: 'male-happy',
    degreeLevel: 'کارشناسی ارشد',
    degreeField: 'مدیریت آموزشی',
    officialYears: '22',
    managementYears: '9',
    phone: '09121234567',
    personnelCode: '40312233',
    schoolCode: '21500123',
    schoolPhone: '021-33445566',
    address: 'تهران، خیابان شریعتی، کوچهٔ دانش، پلاک ۱۲',
    postalCode: '1987654321',
    dorah: 'متوسطه اول',
  }));

  // ۲) حضور و غیاب امروز: کلاس اول ترکیبی، بقیه تقریباً کامل
  const classes = (await get('modiryar.v3.classes')) || [];
  const att = (await get('modiryar.v3.attendance')) || {};
  const day = Object.assign({}, att[dateKey] || {});
  const mix = ['present', 'present', 'absent', 'late', 'present', 'late', 'present', 'absent', 'present', 'present'];
  classes.forEach((c, ci) => {
    const rec = {};
    (c.students || []).forEach((st, i) => {
      rec[st.id] = ci === 0 ? mix[i % mix.length] : (i === 2 ? 'late' : i === 5 ? 'absent' : 'present');
    });
    day[c.id] = rec;
  });
  att[dateKey] = day;
  await put('modiryar.v3.attendance', att);
  log.attendance = Object.keys(day).length;

  // ۲٫۵) پلنر: کارهای متنوع با اولویت، وضعیت و مسئول
  {
    const shift = (n) => {
      const [y, m, d] = dateKey.split('-').map(Number);
      const g = new Date(Date.UTC(2000, 0, 1));
      // تبدیل ساده: از کلید شمسی به میلادی با همان تابع برنامه لازم نیست؛
      // فقط بازه‌ها را با رشته‌های شمسیِ نزدیک می‌سازیم
      return dateKey;
    };
    const plans = [
      { id: 'p1', title: 'برگزاری جلسهٔ شورای معلمان', note: 'دستورکار: بررسی نتایج آزمون‌های مستمر و برنامهٔ هفتهٔ آینده', priority: 'high', status: 'doing', startDate: dateKey, dueDate: dateKey, assigneeName: 'آقای صادقی', rating: 0 },
      { id: 'p2', title: 'تهیهٔ گزارش ماهانهٔ حضور و غیاب', note: 'برای ارائه در جلسهٔ اداره', priority: 'medium', status: 'todo', startDate: dateKey, dueDate: dateKey, assigneeName: 'خانم کاظمی', rating: 0 },
      { id: 'p3', title: 'پیگیری تعمیر آبخوری طبقهٔ دوم', note: 'هماهنگی با پیمانکار تأسیسات', priority: 'high', status: 'todo', startDate: dateKey, dueDate: dateKey, assigneeName: 'آقای رحیمی', rating: 0 },
      { id: 'p4', title: 'بازدید از کلاس‌های پایهٔ هفتم', note: 'ثبت گزارش در پروندهٔ بازدید', priority: 'medium', status: 'done', startDate: dateKey, dueDate: dateKey, assigneeName: 'مهدی همتی علمدارلو', rating: 4 },
      { id: 'p5', title: 'ارسال آمار به منطقه', note: 'سامانهٔ مدارس — مهلت پایان هفته', priority: 'high', status: 'todo', startDate: dateKey, dueDate: dateKey, rating: 0 },
      { id: 'p6', title: 'جلسه با انجمن اولیا و مربیان', note: 'دستورکار: مشارکت در تجهیز آزمایشگاه', priority: 'medium', status: 'doing', startDate: dateKey, dueDate: dateKey, assigneeName: 'خانم یوسفی', rating: 0 },
      { id: 'p7', title: 'به‌روزرسانی پروندهٔ پرسنل', note: 'ثبت مدارک جدید همکاران', priority: 'low', status: 'done', startDate: dateKey, dueDate: dateKey, rating: 5 },
      { id: 'p8', title: 'خرید ملزومات بهداشتی', note: 'بر اساس چک‌لیست هفتگی', priority: 'low', status: 'todo', startDate: dateKey, dueDate: dateKey, rating: 0 },
    ];
    await put('modiryar.v3.plans', plans);
    log.plans = plans.length;
  }

  // ۳) چک‌لیست «بهداشت و فضا» امروز: تیک / ضربدر / خالی
  const lists = (await get('modiryar.v3.checklists')) || [];
  const cl = lists.find((c) => c.id === 'cl1') || lists[0];
  const days = (await get('modiryar.v3.checklistDays')) || {};
  if (cl) {
    const pattern = ['done', 'done', 'fail', 'done', 'fail', 'none', 'done', 'done'];
    const rec = {};
    cl.items.forEach((it, i) => { rec[it.id] = pattern[i % pattern.length]; });
    days[dateKey] = Object.assign({}, days[dateKey] || {}, { [cl.id]: rec });
    await put('modiryar.v3.checklistDays', days);
    log.checklist = cl.items.length;
  }
  log.classes = classes.length;
  return log;
}
"""

shots = []
def shot(page, name, scroll=0, wait=900):
    if scroll:
        page.mouse.move(206, 600)
        for _ in range(int(scroll / 300)):
            page.mouse.wheel(0, 300); page.wait_for_timeout(120)
    page.wait_for_timeout(wait)
    path = os.path.join(OUT, name)
    page.screenshot(path=path, full_page=False)
    shots.append(path)
    print('  ✓', name)

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--force-color-profile=srgb', '--font-render-hinting=none'])
    ctx = browser.new_context(
        viewport={'width': 412, 'height': 915},
        device_scale_factor=3,
        locale='fa-IR',
        timezone_id='Asia/Tehran',
        is_mobile=True,
        has_touch=True,
    )
    # ساعت را روی «صبح» تنظیم کن تا سلامِ داشبورد طبیعی باشد (صبح بخیر)
    now_t = datetime.datetime.now(TEHRAN)
    target = now_t.replace(hour=9, minute=15, second=0, microsecond=0)
    shift_ms = int((target - now_t).total_seconds() * 1000)
    ctx.add_init_script(
        '(() => { const shift = %d; const R = Date;'
        ' class D extends R { constructor(...a){ if (a.length === 0) super(R.now() + shift); else super(...a); }'
        ' static now(){ return R.now() + shift; } }'
        ' D.parse = R.parse; D.UTC = R.UTC; window.Date = D;'
        ' try { localStorage.setItem("modiryar.install.dismissed", "1"); } catch {} })();' % shift_ms
    )
    page = ctx.new_page()
    page.goto(BASE + '/#/tab/0', wait_until='networkidle')
    page.wait_for_timeout(3500)
    print('  seed:', page.evaluate(SEED, {'dateKey': DATE}))
    page.reload(wait_until='networkidle')
    page.wait_for_timeout(3500)

    print('۱) داشبورد'); shot(page, '01-dashboard.png')
    print('۲) چک‌لیست و برنامه‌های امروز'); shot(page, '02-today-checklist.png', scroll=1260)
    print('۳) حضور و غیاب')
    page.goto(BASE + '/#/tab/1'); page.wait_for_timeout(2500); shot(page, '03-attendance.png')
    print('۴) چک‌لیست بهداشت و فضا')
    page.goto(BASE + '/#/Checklist/cl1'); page.wait_for_timeout(2500); shot(page, '04-checklist.png')
    print('۵) امور آموزشی — دانش‌آموزان')
    page.goto(BASE + '/#/tab/1'); page.wait_for_timeout(2200)
    try:
        page.get_by_text('دانش‌آموزان', exact=True).first.click(force=True); page.wait_for_timeout(2000)
    except Exception as e:
        print('   (سگمنت دانش‌آموزان کلیک نشد:', e, ')')
    shot(page, '05-education.png')
    print('۶) برنامه‌ریزی')
    page.goto(BASE + '/#/tab/2'); page.wait_for_timeout(3000); shot(page, '06-planner.png')
    print('۷) امور مالی')
    page.goto(BASE + '/#/tab/3'); page.wait_for_timeout(2500); shot(page, '07-finance.png')
    print('۸) منوی همبرگری')
    page.goto(BASE + '/#/tab/0'); page.wait_for_timeout(2200)
    try:
        page.get_by_label('باز کردن منو').first.click(force=True)
    except Exception:
        page.locator('[aria-label="باز کردن منو"]').first.click(force=True)
    page.wait_for_timeout(1400); shot(page, '08-menu.png', wait=400)
    print('۹) مشخصات مدرسه')
    page.goto(BASE + '/#/Settings'); page.wait_for_timeout(2500)
    try:
        page.get_by_text('مشخصات مدرسه', exact=True).first.scroll_into_view_if_needed()
        page.wait_for_timeout(600)
    except Exception as e:
        print('   (پیمایش نشد:', e, ')')
    shot(page, '09-school.png', wait=600)
    print('۱۰) ظاهر، فونت و آواتارها')
    page.goto(BASE + '/#/Settings/appearance'); page.wait_for_timeout(3000)
    # لنگر متنی: تا «ظاهر برنامه و اندازهٔ متن» پایین برو، چند پیکسل بالاتر بایست
    page.mouse.move(206, 600)
    for dy in (330, 330, 130):
        page.mouse.wheel(0, dy); page.wait_for_timeout(260)
    page.wait_for_timeout(900)
    shot(page, '10-appearance.png', wait=600)

    ctx.close(); browser.close()

print('\n', len(shots), 'اسکرین‌شات ساخته شد در', OUT)
for s in shots:
    print('   ', os.path.basename(s), round(os.path.getsize(s)/1024), 'KB')
