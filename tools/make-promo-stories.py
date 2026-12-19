#!/usr/bin/env python3
"""ساخت استوری‌های تبلیغی مدیریار (۱۰۸۰×۱۹۲۰) با HTML + Playwright.

اجرا:
    python3 tools/make-promo-stories.py

پیش‌نیاز: تصاویر واقعی اپ در store/bazaar/screenshots-1.2.0/ و برش‌های کارت شناور در
store/promo/crops/ (این برش‌ها با PIL از همان اسکرین‌شات‌ها ساخته می‌شوند).
خروجی: store/promo/stories/story-0*.png — آمادهٔ استوری اینستاگرام/تلگرام و بازار.
"""
import base64, os, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CROPS = ROOT / 'store/promo/crops'
OUT = ROOT / 'store/promo/stories'; OUT.mkdir(parents=True, exist_ok=True)
SHOTS = ROOT / 'store/bazaar/screenshots-1.2.0'
FONTS = ROOT / 'web/fonts'
ICON = ROOT / 'store/bazaar/icon-512.png'

def b64(p):
    return 'data:image/png;base64,' + base64.b64encode(pathlib.Path(p).read_bytes()).decode()

FONT_CSS = f"""
@font-face {{ font-family:'Vazir'; src:url('{ (FONTS/'Vazirmatn.woff2').as_uri() }') format('woff2'); font-weight:400; }}
@font-face {{ font-family:'Vazir'; src:url('{ (FONTS/'VazirmatnMedium.woff2').as_uri() }') format('woff2'); font-weight:500; }}
@font-face {{ font-family:'Vazir'; src:url('{ (FONTS/'VazirmatnBold.woff2').as_uri() }') format('woff2'); font-weight:700 900; }}
"""

def story_html(s):
    """s: dict با کلیدهای headline1, headline2, micro, caption, bg, glow, screen, float_img, float_kind"""
    phone_shot = b64(SHOTS / s['screen'])
    float_img = b64(CROPS / s['float_img'])
    icon = b64(ICON)
    return f"""<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<style>
{FONT_CSS}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{background:#0d1f21}}
.story{{
  position:relative;width:1080px;height:1920px;overflow:hidden;
  font-family:'Vazir',sans-serif;color:#fff;
  background:linear-gradient(168deg,{s['bg'][0]} 0%,{s['bg'][1]} 58%,{s['bg'][2]} 100%);
}}
/* لکه‌های نور و بوکه */
.blob{{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55}}
.b1{{width:620px;height:620px;left:-180px;top:-140px;background:{s['glow'][0]}}}
.b2{{width:520px;height:520px;right:-160px;top:240px;background:{s['glow'][1]};opacity:.42}}
.b3{{width:760px;height:760px;left:180px;bottom:-260px;background:{s['glow'][2]};opacity:.30}}
.grain{{position:absolute;inset:0;background:
  radial-gradient(1200px 700px at 50% -10%,rgba(255,255,255,.16),transparent 70%),
  radial-gradient(900px 600px at 80% 110%,rgba(0,0,0,.28),transparent 65%)}}

.head{{position:absolute;top:150px;right:0;left:0;text-align:center;padding:0 70px;z-index:6}}
.headline{{font-weight:900;font-size:88px;line-height:1.42;letter-spacing:-1px;
  text-shadow:0 10px 40px rgba(0,0,0,.28)}}
.headline .l2{{font-size:80px;opacity:.98}}

/* گوشی */
.device{{position:absolute;left:50%;transform:translateX(-50%);top:520px;width:648px;height:1050px;
  border-radius:92px;border:3px solid rgba(255,255,255,.34);
  background:rgba(255,255,255,.10);box-shadow:0 50px 120px rgba(0,0,0,.36),inset 0 1px 0 rgba(255,255,255,.4);
  overflow:hidden;z-index:2}}
.notch{{position:absolute;top:26px;left:50%;transform:translateX(-50%);width:190px;height:26px;border-radius:20px;
  background:rgba(255,255,255,.22);z-index:5}}
.screen{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center;
  filter:blur(7px) brightness(1.03) saturate(1.05);opacity:.94}}
.fade{{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.16) 0%,rgba(255,255,255,0) 22%,rgba(0,0,0,.10) 72%,rgba(0,0,0,.34) 100%)}}

/* کارت شناور */
.float{{position:absolute;left:50%;top:1215px;transform:translateX(-50%);z-index:8;
  width:{s['float_w']}px;border-radius:{s['float_r']}px;overflow:hidden;background:#fff;
  box-shadow:0 40px 90px rgba(0,0,0,.34),0 0 0 10px rgba(255,255,255,.14)}}
.float img{{display:block;width:100%}}
.glowring{{position:absolute;left:50%;top:{s['ring_top']}px;transform:translateX(-50%);
  width:520px;height:520px;border-radius:50%;background:radial-gradient(circle,{s['ring']} 0%,transparent 66%);
  filter:blur(24px);z-index:7;opacity:.75}}

.caption{{position:absolute;top:1622px;left:0;right:0;text-align:center;font-size:33px;font-weight:500;
  color:rgba(255,255,255,.88);z-index:9;padding:0 120px;line-height:1.7}}
.brand{{position:absolute;bottom:74px;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:18px;z-index:9}}
.brand img{{width:84px;height:84px;border-radius:24px;box-shadow:0 12px 30px rgba(0,0,0,.3)}}
.brand .nm{{font-size:38px;font-weight:900;letter-spacing:-.5px}}
.brand .tg{{font-size:24px;opacity:.8;font-weight:500;margin-top:2px}}
</style></head><body>
<div class="story">
  <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="grain"></div>

  <div class="head">
    <div class="headline">{s['headline1']}<br><span class="l2">{s['headline2']}</span></div>
  </div>

  <div class="glowring"></div>
  <div class="device">
    <img class="screen" src="{phone_shot}">
    <div class="fade"></div>
    <div class="notch"></div>
  </div>

  <div class="float"><img src="{float_img}"></div>

  <div class="caption">{s['caption']}</div>
  <div class="brand">
    <img src="{icon}">
    <div><div class="nm">مدیریار</div><div class="tg">دستیار مدیر مدرسه</div></div>
  </div>
</div></body></html>"""

STORIES = [
    dict(
        name='story-01-attendance.png',
        headline1='حضور و غیاب؛',
        headline2='در چند ثانیه، بدون کاغذ',
        caption='حاضر، غایب، تأخیر — با یک لمس ثبت می‌شود',
        bg=('#5A8F93', '#3B7175', '#1F4A4E'),
        glow=('#9FE3E6', '#7CC8CC', '#0E2F33'),
        screen='03-attendance.png',
        float_img='att-one.png', float_w=760, float_r=44, ring_top=1090, ring='rgba(255,255,255,.30)',
    ),
    dict(
        name='story-02-checklist.png',
        headline1='چک‌لیست‌های روزانه؛',
        headline2='همیشه آمادهٔ بررسی',
        caption='تیک، ضربدر و پیگیری موارد — به تفکیک هر روز',
        bg=('#4E8A7E', '#356C66', '#173F41'),
        glow=('#BEEBD3', '#8FD9C4', '#0C2E30'),
        screen='04-checklist.png',
        float_img='chk-mix.png', float_w=780, float_r=44, ring_top=1090, ring='rgba(214,255,238,.30)',
    ),
    dict(
        name='story-03-finance.png',
        headline1='امور مالی؛',
        headline2='دریافت و پرداخت یک‌جا',
        caption='دسته‌بندی، سند و جمع ماه — بدون دفتر و ماشین‌حساب',
        bg=('#3F7C86', '#2C5F69', '#12333A'),
        glow=('#9CD8E8', '#7CC0D6', '#0B2830'),
        screen='07-finance.png',
        float_img='fin-summary.png', float_w=800, float_r=44, ring_top=1090, ring='rgba(200,240,255,.28)',
    ),
]

with sync_playwright() as p:
    b = p.chromium.launch(args=['--force-color-profile=srgb'])
    pg = b.new_page(viewport={'width':1080,'height':1920}, device_scale_factor=1)
    for s in STORIES:
        html_path = OUT / ('tmp-' + s['name'] + '.html')
        html_path.write_text(story_html(s), encoding='utf-8')
        pg.goto(html_path.as_uri())
        pg.wait_for_timeout(1400)
        out = OUT / s['name']
        pg.screenshot(path=str(out), clip={'x':0,'y':0,'width':1080,'height':1920})
        print('  ✓', out.name, round(out.stat().st_size/1024), 'KB')
    b.close()
