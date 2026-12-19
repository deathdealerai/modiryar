#!/usr/bin/env python3
"""ساخت ۱۰ استوری تبلیغی مدیریار (۱۰۸۰×۱۹۲۰) — هر استوری با رنگ یکی از ده تم آواتار مدیر.

اجرا:
    npm run build:web
    (cd dist && python3 -m http.server 8123 --bind 0.0.0.0 &)
    python3 tools/promo-screens.py http://127.0.0.1:8123     # تصاویر تکمیلی (جلسات، برنامه، تقویم…)
    python3 tools/make-promo-stories.py

ورودی‌ها: اسکرین‌شات‌های واقعی اپ در store/bazaar/screenshots-1.2.0/ و store/promo/shots/
برش کارت شناور: store/promo/crops/  ·  خروجی: store/promo/stories/
"""
import base64, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CROPS = ROOT / 'store/promo/crops'
SHOTS = ROOT / 'store/bazaar/screenshots-1.2.0'
EXTRA = ROOT / 'store/promo/shots'
OUT = ROOT / 'store/promo/stories'
OUT.mkdir(parents=True, exist_ok=True)
FONTS = ROOT / 'web/fonts'
ICON = ROOT / 'store/promo/icon.png'


def b64(p):
    return 'data:image/png;base64,' + base64.b64encode(pathlib.Path(p).read_bytes()).decode()


def mix(c, other, t):
    """ترکیب رنگ c با other به نسبت t (0..1)"""
    a = [int(c[i:i+2], 16) for i in (1, 3, 5)]
    b = [int(other[i:i+2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def shades(primary):
    """گرادیان سه‌ای برند از هر تم: روشن‌تر → اصل → تیره‌تر"""
    return (mix(primary, '#ffffff', 0.30), primary, mix(primary, '#000000', 0.52))


FONT_CSS = f"""
@font-face {{ font-family:'Vazir'; src:url('{ (FONTS/'Vazirmatn.woff2').as_uri() }') format('woff2'); font-weight:400 500; }}
@font-face {{ font-family:'Vazir'; src:url('{ (FONTS/'VazirmatnBold.woff2').as_uri() }') format('woff2'); font-weight:700 900; }}
"""

# قاب گوشی با نسبت واقعی ۹:۱۹٫۵
DEV_W = 560
DEV_H = round(DEV_W * 19.5 / 9)          # ۱۲۱۳
DEV_TOP = 468


def story_html(s):
    c1, c2, c3 = shades(s['primary'])
    g1 = mix(s['accent'], '#ffffff', 0.35)
    head = b64(SHOTS / s['screen']) if (SHOTS / s['screen']).exists() else b64(EXTRA / s['screen'])
    card = b64(CROPS / s['crop'])
    icon = b64(ICON)
    return f"""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>
{FONT_CSS}
*{{box-sizing:border-box;margin:0;padding:0}}
.story{{position:relative;width:1080px;height:1920px;overflow:hidden;font-family:'Vazir',sans-serif;color:#fff;
  background:linear-gradient(172deg,{c1} 0%,{c2} 46%,{c3} 100%)}}
.blob{{position:absolute;border-radius:50%;filter:blur(80px)}}
.b1{{width:640px;height:640px;left:-190px;top:-180px;background:{g1};opacity:.42}}
.b2{{width:560px;height:560px;right:-180px;top:300px;background:{mix(s['accent'],'#ffffff',.6)};opacity:.26}}
.b3{{width:820px;height:820px;left:160px;bottom:-300px;background:{mix(s['primary'],'#000000',.35)};opacity:.55}}
.veil{{position:absolute;inset:0;background:
  linear-gradient(180deg,rgba(0,0,0,.28) 0%,rgba(0,0,0,0) 34%),
  radial-gradient(900px 620px at 78% 106%,rgba(0,0,0,.30),transparent 62%)}}

.head{{position:absolute;top:132px;left:0;right:0;text-align:center;padding:0 60px;z-index:6}}
.headline{{font-weight:900;font-size:96px;line-height:1.36;letter-spacing:-1.5px;text-shadow:0 12px 44px rgba(0,0,0,.34)}}
.headline .l2{{font-size:88px;opacity:.97}}
.kicker{{display:inline-block;margin-top:26px;font-size:30px;font-weight:500;padding:12px 26px;border-radius:999px;
  background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.24);backdrop-filter:blur(6px)}}

.device{{position:absolute;left:50%;transform:translateX(-50%);top:{DEV_TOP}px;width:{DEV_W}px;height:{DEV_H}px;
  border-radius:74px;border:3px solid rgba(255,255,255,.34);background:rgba(255,255,255,.10);
  box-shadow:0 54px 120px rgba(0,0,0,.40),inset 0 1px 0 rgba(255,255,255,.42);overflow:hidden;z-index:2}}
.notch{{position:absolute;top:22px;left:50%;transform:translateX(-50%);width:150px;height:22px;border-radius:16px;
  background:rgba(255,255,255,.26);z-index:5}}
.screen{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center;
  filter:blur(7px) brightness(1.03) saturate(1.05);opacity:.94}}
.fade{{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.18) 0%,rgba(255,255,255,0) 24%,rgba(0,0,0,.12) 70%,rgba(0,0,0,.42) 100%)}}

.ring{{position:absolute;left:50%;top:{s['ring_top']}px;transform:translateX(-50%);width:540px;height:540px;border-radius:50%;
  background:radial-gradient(circle,{mix(s['accent'],'#ffffff',.25)} 0%,transparent 66%);filter:blur(26px);opacity:.55;z-index:7}}
.float{{position:absolute;left:50%;top:{s['card_top']}px;transform:translateX(-50%);z-index:8;width:{s['card_w']}px;
  border-radius:40px;overflow:hidden;background:#fff;box-shadow:0 40px 96px rgba(0,0,0,.38),0 0 0 10px rgba(255,255,255,.13)}}
.float img{{display:block;width:100%}}

.caption{{position:absolute;top:1706px;left:0;right:0;text-align:center;font-size:32px;font-weight:500;
  color:rgba(255,255,255,.9);z-index:9;padding:0 110px;line-height:1.6}}
.brand{{position:absolute;bottom:56px;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:16px;z-index:9}}
.brand img{{width:80px;height:80px;border-radius:23px;box-shadow:0 12px 30px rgba(0,0,0,.32)}}
.nm{{font-size:36px;font-weight:900}}
.tg{{font-size:23px;opacity:.82;font-weight:500;margin-top:2px}}
</style></head><body>
<div class="story">
  <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="veil"></div>
  <div class="head">
    <div class="headline">{s['l1']}<br><span class="l2">{s['l2']}</span></div>
    <div class="kicker">{s['kicker']}</div>
  </div>
  <div class="ring"></div>
  <div class="device">
    <img class="screen" src="{head}">
    <div class="fade"></div><div class="notch"></div>
  </div>
  <div class="float"><img src="{card}"></div>
  <div class="caption">{s['caption']}</div>
  <div class="brand"><img src="{icon}"><div><div class="nm">مدیریار</div><div class="tg">دستیار مدیر مدرسه</div></div></div>
</div></body></html>"""


STORIES = [
    dict(n='01', key='dashboard', primary='#48797D', accent='#558487',
         l1='دفتر مدیر،', l2='در جیب شما', kicker='۱۰ قابلیت در یک برنامه',
         caption='داشبورد، آمار و حضور امروز — یک نگاه', screen='01-dashboard.png',
         crop='dashboard.png', card_w=560, card_top=1150, ring_top=1040),
    dict(n='02', key='attendance', primary='#0E7C86', accent='#14A8B4',
         l1='حضور،', l2='در چند ثانیه', kicker='حتی با ثبت صوتی',
         caption='حاضر، غایب، تأخیر — با یک لمس', screen='03-attendance.png',
         crop='attendance.png', card_w=620, card_top=1170, ring_top=1060),
    dict(n='03', key='students', primary='#2563EB', accent='#3B82F6',
         l1='هر دانش‌آموز،', l2='یک پروندهٔ کامل', kicker='کلاس‌ها و پرسنل',
         caption='سابقهٔ غیبت، تأخیر و یادداشت‌ها', screen='05-education.png',
         crop='students.png', card_w=640, card_top=1200, ring_top=1080),
    dict(n='04', key='planner', primary='#3E9C96', accent='#6FBDB6',
         l1='کارها،', l2='فراموش نمی‌شوند', kicker='پلنر حرفه‌ای مدیر',
         caption='اولویت، مسئول و بازهٔ زمانی هر کار', screen='06-planner.png',
         crop='planner.png', card_w=620, card_top=1170, ring_top=1060),
    dict(n='05', key='finance', primary='#2F7D4F', accent='#5AA375',
         l1='حساب و کتاب،', l2='شفاف و ساده', kicker='دریافت و پرداخت',
         caption='دسته‌بندی، سند و جمع ماه', screen='07-finance.png',
         crop='finance.png', card_w=610, card_top=1180, ring_top=1070),
    dict(n='06', key='checklist', primary='#B45309', accent='#D97706',
         l1='چک‌لیست،', l2='هر روز آماده', kicker='تیک، ضربدر، پیگیری',
         caption='وضعیت هر روز جدا ثبت می‌شود', screen='04-checklist.png',
         crop='checklist.png', card_w=620, card_top=1170, ring_top=1060),
    dict(n='07', key='meetings', primary='#D97A29', accent='#E89A4F',
         l1='اولیا،', l2='در جریان', kicker='جلسه و مراجعه',
         caption='یادداشت صوتی و پیگیری جلسات', screen='meetings.png',
         crop='meetings.png', card_w=600, card_top=1180, ring_top=1070),
    dict(n='08', key='schedule', primary='#92557F', accent='#B57BA3',
         l1='برنامه،', l2='همیشه همراه', kicker='کلاسی و امتحانی',
         caption='برنامهٔ کلاس‌ها و آزمون‌ها یک‌جا', screen='schedule.png',
         crop='schedule.png', card_w=610, card_top=1170, ring_top=1060),
    dict(n='09', key='calendar', primary='#C2255C', accent='#E0457B',
         l1='تقویم،', l2='بدون اشتباه', kicker='شمسی و مناسبت‌ها',
         caption='تقویم رسمی، آلارم و یادآور', screen='calendar.png',
         crop='calendar.png', card_w=600, card_top=1180, ring_top=1070),
    dict(n='10', key='offline', primary='#A21CAF', accent='#C84FC9',
         l1='آفلاین،', l2='بی‌نگرانی', kicker='داده روی گوشی خودت',
         caption='بدون اینترنت، بدون سرور، بدون ثبت‌نام', screen='01-dashboard.png',
         crop='offline.png', card_w=600, card_top=1180, ring_top=1070),
]


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--force-color-profile=srgb'])
        pg = b.new_page(viewport={'width': 1080, 'height': 1920}, device_scale_factor=1)
        for s in STORIES:
            f = OUT / f"story-{s['n']}-{s['key']}.png"
            tmp = OUT / '_tmp.html'
            tmp.write_text(story_html(s), encoding='utf-8')
            pg.goto(tmp.as_uri())
            pg.wait_for_timeout(1200)
            pg.screenshot(path=str(f), clip={'x': 0, 'y': 0, 'width': 1080, 'height': 1920})
            # کم‌حجم‌سازی: پالت ۲۵۶ رنگ بدون دیثر (گرادیان یکنواخت می‌ماند، حجم ~۲۵۰KB)
            q = Image.open(f).convert('RGB').quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE)
            q.save(f, optimize=True)
            print('  ✓', f.name, round(f.stat().st_size / 1024), 'KB')
        tmp.unlink(missing_ok=True)
        b.close()


if __name__ == '__main__':
    main()
