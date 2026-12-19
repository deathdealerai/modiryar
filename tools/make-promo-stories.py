#!/usr/bin/env python3
"""ساخت ۱۰ استوری تبلیغی مدیریار — سبک روشن و مینیمال (نمونهٔ استوری‌های اپ بانکی).

قواعد طرح:
  • پس‌زمینهٔ سفید/سفید گرم با ته‌رنگ بسیار ملایم از رنگ تم
  • تیتر کوتاه و درشت (تیره)، خط باریک رنگی زیر آن
  • زیرتیتر دو خطی راست‌چین + نشان آیکونی مربع‌گرد
  • قهرمان تصویر: گوشی با اسکرین‌شات واقعی + کارت شناور از همان صفحه
  • نشان برند در پایین

خروجی: store/promo/stories/*.png (۱۰۸۰×۱۹۲۰، هر فایل زیر ۱MB)
اجرا:  python3 tools/make-promo-stories.py
"""
import base64, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / 'store/bazaar/screenshots-1.2.0'
EXTRA = ROOT / 'store/promo/shots'
CROPS = ROOT / 'store/promo/crops'
OUT = ROOT / 'store/promo/stories'
FONTS = ROOT / 'web/fonts'
OUT.mkdir(parents=True, exist_ok=True)


def b64(p: pathlib.Path) -> str:
    return 'data:image/png;base64,' + base64.b64encode(p.read_bytes()).decode()


def mix(c: str, other: str, t: float) -> str:
    a = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(other[i:i + 2], 16) for i in (1, 3, 5)]
    return '#%02X%02X%02X' % tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


# آیکون‌های خطی ساده، یکدست (ضخامت ۱٫۷، گوشهٔ نرم)
ICON = {
    'mic': '<path d="M12 3.2a2.8 2.8 0 0 1 2.8 2.8v5a2.8 2.8 0 0 1-5.6 0v-5A2.8 2.8 0 0 1 12 3.2Z"/><path d="M5.6 11.2a6.4 6.4 0 0 0 12.8 0"/><path d="M12 17.6V21"/><path d="M8.4 21h7.2"/>',
    'grid': '<rect x="3.5" y="3.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2.2"/>',
    'user': '<circle cx="12" cy="8" r="3.8"/><path d="M4.8 20.2a7.2 7.2 0 0 1 14.4 0"/>',
    'report': '<path d="M7 3.5h6.6L19 9v11.5H7z" /><path d="M13.4 3.6V9H19"/><path d="M10 13.5h6"/><path d="M10 17h4"/>',
    'calendar': '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17"/><path d="M8.5 3v4"/><path d="M15.5 3v4"/>',
    'bell': '<path d="M12 3.6a5.6 5.6 0 0 1 5.6 5.6c0 4 1.4 5.4 1.4 5.4H5s1.4-1.4 1.4-5.4A5.6 5.6 0 0 1 12 3.6Z"/><path d="M10 18.4a2.2 2.2 0 0 0 4 0"/>',
    'wallet': '<rect x="3.5" y="6" width="17" height="13" rx="3.4"/><path d="M3.5 10.5h17"/><circle cx="17" cy="15" r="1.3"/>',
    'check': '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 9.2h8"/><path d="M8 13h5"/><path d="M8 16.6h3"/>',
    'chat': '<path d="M4 6.5A3 3 0 0 1 7 3.5h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H10l-4.6 3.4V15.5H7a3 3 0 0 1-3-3Z"/>',
    'shield': '<path d="M12 3.2 19 6v6.2c0 4.2-2.9 7-7 8.6-4.1-1.6-7-4.4-7-8.6V6Z"/><path d="M9.2 12.1l2 2 3.6-3.9"/>',
}

# رنگ هر استوری = رنگ یکی از ده تم آواتار مدیر (lib/theme.ts → THEME_BY_AVATAR)
STORIES = [
    dict(n=1, key='voice',
         title='حضور با صدا',
         sub='کل کلاس را با حرف زدن حاضر کن؛ حاضر، غایب و تأخیر — بدون کلیک!',
         accent='#0E7C86', icon='mic',
         screen=SHOTS / '03-attendance.png', crop=CROPS / 'attendance.png', crop_w=392, rot=-3.4),
    dict(n=2, key='today',
         title='کارتابل امروز',
         sub='صبح که می‌رسی، بدان چه کاری مانده و چه کاری فوری است!',
         accent='#48797D', icon='grid',
         screen=SHOTS / '01-dashboard.png', crop=CROPS / 'dashboard.png', crop_w=392, rot=-3.0),
    dict(n=3, key='student',
         title='پروندهٔ دانش‌آموز',
         sub='سابقهٔ غیبت، تأخیر، نمره و یادداشت هر دانش‌آموز، یک‌جا!',
         accent='#2563EB', icon='user',
         screen=SHOTS / '05-education.png', crop=CROPS / 'students.png', crop_w=392, rot=-2.6),
    dict(n=4, key='weekly',
         title='گزارش هفتگی، آماده',
         sub='نمودار، آمار و PDF گزارش هفته را در چند ثانیه بگیر و بفرست!',
         accent='#C2255C', icon='report',
         screen=EXTRA / 'weekly.png', crop=CROPS / 'weekly.png', crop_w=392, rot=-3.2),
    dict(n=5, key='schedule',
         title='برنامهٔ هفته و آزمون',
         sub='برنامهٔ کلاس‌ها و آزمون‌ها همیشه همراهت؛ خروجی چاپ و پوستر!',
         accent='#92557F', icon='calendar',
         screen=EXTRA / 'schedule.png', crop=CROPS / 'schedule.png', crop_w=392, rot=-3.4),
    dict(n=6, key='alarm',
         title='تقویم با آلارم',
         sub='تقویم شمسی، تعطیلات و یادآور؛ هیچ جلسه‌ای فراموش نمی‌شود!',
         accent='#B45309', icon='bell',
         screen=EXTRA / 'calendar.png', crop=CROPS / 'calendar.png', crop_w=392, rot=-3.0),
    dict(n=7, key='finance',
         title='مالی مدرسه، شفاف',
         sub='درآمد، هزینه، دسته‌بندی و سند؛ جمع هر ماه یک نگاه!',
         accent='#2F7D4F', icon='wallet',
         screen=SHOTS / '07-finance.png', crop=CROPS / 'finance.png', crop_w=392, rot=-3.2),
    dict(n=8, key='checklist',
         title='چک‌لیست روز مدیر',
         sub='کارهای روز و هفته؛ بدان چه کاری انجام شده و چه کاری مانده!',
         accent='#D97A29', icon='check',
         screen=SHOTS / '04-checklist.png', crop=CROPS / 'checklist.png', crop_w=392, rot=-3.0),
    dict(n=9, key='meetings',
         title='جلسات اولیا و پیگیری',
         sub='جلسه، یادداشت و یادداشت صوتی؛ پیگیری اولیا یک‌جا می‌ماند!',
         accent='#3E9C96', icon='chat',
         screen=EXTRA / 'meetings.png', crop=CROPS / 'meetings.png', crop_w=392, rot=-3.4),
    dict(n=10, key='offline',
         title='آفلاین و امن',
         sub='همه‌چیز روی گوشی خودت؛ بدون اینترنت، بدون سرور، بدون ثبت‌نام!',
         accent='#A21CAF', icon='shield',
         screen=EXTRA / 'backup.png', crop=CROPS / 'offline.png', crop_w=392, rot=-3.0),
]


def story_html(s) -> str:
    s = dict(s)
    s.setdefault('phone_w', 512)
    accent = s['accent']
    soft = mix(accent, '#FFFFFF', 0.90)   # ته‌رنگ بسیار ملایم
    font_b = b64(FONTS / 'VazirmatnBold.woff2')
    font_r = b64(FONTS / 'Vazirmatn.woff2')
    icon = ICON[s['icon']]
    return f"""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
@font-face{{font-family:V;src:url({font_b}) format('woff2');font-weight:700 900}}
@font-face{{font-family:V;src:url({font_r}) format('woff2');font-weight:300 600}}
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1080px;height:1920px;overflow:hidden;font-family:V;background:#FFFFFF;position:relative}}
.bg{{position:absolute;inset:0;background:
   radial-gradient(760px 420px at 50% -6%, {soft} 0%, rgba(255,255,255,0) 62%),
   radial-gradient(680px 460px at 50% 108%, {mix(accent,'#FFFFFF',0.94)} 0%, rgba(255,255,255,0) 60%),
   linear-gradient(180deg,#FFFFFF 0%,#FDFDFE 55%,#FFFFFF 100%)}}
.head{{position:absolute;top:126px;left:0;right:0;text-align:center}}
h1{{font-weight:800;font-size:86px;line-height:1.18;color:#3B3B41;letter-spacing:-1px}}
.rule{{margin:26px auto 0;width:600px;height:3px;border-radius:3px;
  background:linear-gradient(90deg,{mix(accent,'#FFFFFF',0.86)} 0%,{accent} 50%,{mix(accent,'#FFFFFF',0.86)} 100%)}}
.sub{{margin:40px auto 0;width:894px;display:flex;align-items:center;gap:20px}}
.badge{{flex:0 0 auto;width:96px;height:96px;border-radius:27px;background:#fff;display:flex;align-items:center;justify-content:center;
  box-shadow:0 12px 28px rgba(17,24,39,.10),0 1px 0 rgba(255,255,255,.9) inset}}
.badge svg{{width:50px;height:50px;stroke:{accent};fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}}
.sub p{{flex:1;text-align:right;font-weight:500;font-size:41px;line-height:1.62;color:#76767E}}
.stage{{position:absolute;top:498px;left:0;right:0;display:flex;justify-content:center}}
.hero{{position:relative;width:{s['phone_w']}px}}
.pedestal{{position:absolute;bottom:-34px;left:50%;transform:translateX(-50%);width:118%;height:110px;border-radius:50%;
  background:radial-gradient(closest-side,{mix(accent,'#FFFFFF',0.78)},rgba(255,255,255,0));filter:blur(8px);opacity:.6}}
.phone{{position:relative;width:100%;border-radius:56px;background:#fff;padding:11px;
  transform:rotate({s['rot']}deg);box-shadow:0 40px 90px rgba(20,32,50,.18),0 10px 24px rgba(20,32,50,.10),0 0 0 1px rgba(20,32,50,.06)}}
.phone img{{display:block;width:100%;border-radius:46px}}
.float{{position:absolute;left:-148px;bottom:-70px;width:{s['crop_w']}px;border-radius:30px;background:#fff;
  box-shadow:0 28px 60px rgba(20,32,50,.22),0 6px 16px rgba(20,32,50,.10),0 0 0 1px rgba(20,32,50,.06);
  transform:rotate(2.6deg);overflow:hidden;transform-origin:center}}
.float img{{display:block;width:100%}}
.brand{{position:absolute;bottom:54px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:12px}}
.brand img{{width:86px;height:86px;border-radius:24px;box-shadow:0 10px 24px rgba(20,32,50,.16)}}
.brand .nm{{font-size:32px;font-weight:700;color:#9C9CA4;letter-spacing:.2px}}
</style></head><body>
  <div class="bg"></div>
  <div class="head">
    <h1>{s['title']}</h1>
    <div class="rule"></div>
    <div class="sub">
      <div class="badge"><svg viewBox="0 0 24 24">{icon}</svg></div>
      <p>{s['sub']}</p>
    </div>
  </div>
  <div class="stage"><div class="hero">
    <div class="pedestal"></div>
    <div class="phone"><img src="{b64(s['screen'])}"></div>
    <div class="float"><img src="{b64(s['crop'])}"></div>
  </div></div>
  <div class="brand"><img src="{b64(ROOT / 'store/promo/icon.png')}"><div class="nm">مدیریار</div></div>
</body></html>"""


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--force-color-profile=srgb'])
        pg = b.new_page(viewport={'width': 1080, 'height': 1920}, device_scale_factor=1)
        for s in STORIES:
            f = OUT / f"story-{s['n']:02d}-{s['key']}.png"
            tmp = OUT / '_tmp.html'
            tmp.write_text(story_html(s), encoding='utf-8')
            pg.goto(tmp.as_uri())
            pg.wait_for_timeout(1100)
            pg.screenshot(path=str(f), clip={'x': 0, 'y': 0, 'width': 1080, 'height': 1920})
            # کم‌حجم‌سازی: پالت ۲۵۶ رنگ بدون دیثر
            q = Image.open(f).convert('RGB').quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE)
            q.save(f, optimize=True)
            print('  ✓', f.name, round(f.stat().st_size / 1024), 'KB')
        tmp.unlink(missing_ok=True)
        b.close()


if __name__ == '__main__':
    main()
