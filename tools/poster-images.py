#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# =============================================================================
#  مدیریار — پوستر همهٔ تصاویر برنامه
#
#  همهٔ تصویرهای واقعی برنامه (assets/ + آیکون‌های وب) را در یک پوستر نشان می‌دهد
#  تا نگاه یک‌نگاهی به هویت بصری ممکن باشد. با هر تغییر لوگو/آواتار، دوباره بساز.
#
#  استفاده:
#     python3 tools/poster-images.py [خروجی.png]
#  پیش‌نیاز:  pip install pillow arabic-reshaper python-bidi
# =============================================================================
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'poster-app-images.png')

W = 2100
PAD = 78
COLS = 5
CARD_W, CARD_H = 340, 372
GAP = 26
THUMB = 250

BG = (244, 243, 250)
INK = (32, 30, 52)
MUTED = (110, 106, 136)
TEAL = (72, 121, 125)
PURPLE = (108, 92, 208)
CARD = (255, 255, 255)
LINE = (226, 223, 240)

FA_DIGITS = str.maketrans('0123456789', '۰۱۲۳۴۵۶۷۸۹')


# Pillow این نسخه با Raqm ساخته شده است؛ خودش شکل‌دهی و راست‌به‌چپ را انجام می‌دهد.
HAS_RAQM = ImageFont.core.HAVE_RAQM


def fa(text):
    return text


def txt(d, xy, text, f, fill, anchor='ra'):
    """نوشتن متن فارسی (راست‌به‌چپ) روی بوم."""
    kw = dict(font=f, fill=fill, anchor=anchor)
    if HAS_RAQM:
        kw.update(direction='rtl', language='fa')
    d.text(xy, text, **kw)


def measure(d, text, f):
    if HAS_RAQM:
        return d.textlength(text, font=f, direction='rtl')
    return d.textlength(text, font=f)


def needs_backing(im):
    """تصویرِ سفیدِ شفاف روی کارت سفید دیده نمی‌شود → روی زمینهٔ سبزآبی بنشیند."""
    if im.mode != 'RGBA':
        return False
    px = im.convert('RGBA').getdata()
    vals = [p[:3] for p in px if p[3] > 40]
    if not vals:
        return False
    lum = sum((0.2126 * r + 0.7152 * g + 0.0722 * b) for r, g, b in vals) / len(vals)
    return lum > 200


def font(name, size):
    return ImageFont.truetype(os.path.join(ROOT, 'assets', 'fonts', name), size)


def fa_num(n):
    return str(n).translate(FA_DIGITS)


# نسخه‌های رنگی تصویرسازی داشبورد — هر تم/آواتار یک نسخه (ساخت: tools/recolor-hero.py)
HERO_HUES_FA = [('teal', 'فیروزه‌ای'), ('blue', 'آبی'), ('green', 'سبز'), ('amber', 'کهربایی'),
                ('magenta', 'ارغوانی'), ('plum', 'آلویی'), ('rose', 'رزی')]
HERO_ITEMS = [
    (f'assets/hero/hero-{key}-{mode}.png', f'داشبورد · {fa} · {"روشن" if mode == "light" else "تیره"}')
    for key, fa in HERO_HUES_FA
    for mode in ('light', 'dark')
]

SECTIONS = [
    ('هویت بصری برنامه', TEAL, [
        ('assets/icon.png', 'آیکون برنامه'),
        ('assets/adaptive-icon.png', 'آیکون تطبیقی'),
        ('assets/android-icon-foreground.png', 'پیش‌زمینهٔ تطبیقی'),
        ('assets/android-icon-background.png', 'پس‌زمینهٔ تطبیقی'),
        ('assets/android-icon-monochrome.png', 'مونوکروم · آیکون تم‌دار'),
        ('assets/splash.png', 'پردهٔ شروع'),
        ('assets/logo-transparent.png', 'لوگوی شفاف · کشو و اسپلش'),
        ('assets/favicon.png', 'فاوآیکون'),
    ]),
    ('تصویرسازی داشبورد', PURPLE, [
        ('assets/hero-school.png', 'تصویر مادر (منبع بازرنگ‌آمیزی)'),
    ] + HERO_ITEMS),
    ('آواتارها', TEAL, [
        ('assets/avatar.png', 'آواتار پیش‌فرض'),
        ('assets/avatar-male-happy.png', 'آقا · خوش‌رو'),
        ('assets/avatar-male-serious.png', 'آقا · جدی'),
        ('assets/avatar-male-thoughtful.png', 'آقا · متفکر'),
        ('assets/avatar-female-happy.png', 'خانم · خوش‌رو'),
        ('assets/avatar-female-serious.png', 'خانم · جدی'),
        ('assets/avatar-female-thoughtful.png', 'خانم · متفکر'),
        ('assets/avatar-mojerreb-male.png', 'معلم مجرب · آقا'),
        ('assets/avatar-mojerreb-female.png', 'معلم مجرب · خانم'),
        ('assets/avatar-nomoallem-male.png', 'نومعلم · آقا'),
        ('assets/avatar-nomoallem-female.png', 'نومعلم · خانم'),
    ]),
    ('آیکون‌های وب و PWA', PURPLE, [
        ('web/icons/v4/icon-16.png', '۱۶'),
        ('web/icons/v4/icon-32.png', '۳۲'),
        ('web/icons/v4/icon-48.png', '۴۸'),
        ('web/icons/v4/icon-96.png', '۹۶'),
        ('web/icons/v4/icon-192.png', '۱۹۲'),
        ('web/icons/v4/icon-512.png', '۵۱۲'),
        ('web/icons/v4/maskable-192.png', 'ماسک‌دار ۱۹۲'),
        ('web/icons/v4/apple-touch-icon.png', 'اپل‌تاک ۱۸۰'),
    ]),
]


def rows_for(n):
    return (n + COLS - 1) // COLS


def main():
    total = sum(len(items) for _, _, items in SECTIONS)
    header_h = 300
    section_head = 96
    def dims(n):
        if n == 1:  # یک تصویر → کارت پهن‌تر تا فضا خالی نماند
            return CARD_W * 2 + GAP, CARD_H + 80, 400
        return CARD_W, CARD_H, THUMB

    def grid_h(n):
        return rows_for(n) * (dims(n)[1] + GAP)

    H = header_h + sum(section_head + grid_h(len(it)) + 26 for _, _, it in SECTIONS) + 150

    img = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(img)

    f_title = font('Vazirmatn-Bold.ttf', 76)
    f_sub = font('Vazirmatn-Regular.ttf', 30)
    f_sec = font('Vazirmatn-Bold.ttf', 40)
    f_badge = font('Vazirmatn-Medium.ttf', 26)
    f_cap = font('Vazirmatn-Medium.ttf', 25)
    f_foot = font('Vazirmatn-Regular.ttf', 27)

    # ---- سرصفحه
    d.rectangle([0, 0, W, header_h - 40], fill=(235, 233, 246))
    logo = Image.open(os.path.join(ROOT, 'assets', 'icon.png')).convert('RGBA')
    logo = logo.resize((190, 190), Image.LANCZOS)
    mask = Image.new('L', (190, 190), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, 189, 189], radius=44, fill=255)
    logo.putalpha(mask)
    img.paste(logo, (PAD, 58), logo)

    txt(d, (W - PAD, 62), 'تصاویر مدیریار', f_title, INK)
    txt(d, (W - PAD, 160), 'همهٔ تصویرهای برنامه در یک نگاه', f_sub, MUTED)
    txt(d, (W - PAD, 204),
        f'{fa_num(total)} تصویر · {fa_num(len(SECTIONS))} گروه · نسخهٔ ۱٫۲٫۰',
        f_sub, TEAL)

    y = header_h
    for title, color, items in SECTIONS:
        # سرِ بخش
        d.rounded_rectangle([PAD, y + 6, PAD + 10, y + 54], radius=5, fill=color)
        txt(d, (PAD + 28, y + 2), title, f_sec, INK, anchor='la')
        badge = f'{fa_num(len(items))} تصویر'
        bw = measure(d, badge, f_badge)
        d.rounded_rectangle([W - PAD - bw - 34, y + 10, W - PAD, y + 54], radius=22, fill=(255, 255, 255))
        txt(d, (W - PAD - 17, y + 14), badge, f_badge, MUTED)
        d.line([PAD, y + 74, W - PAD, y + 74], fill=LINE, width=2)
        y += section_head

        # کارت‌ها
        cw, ch, th_max = dims(len(items))
        for i, (rel, caption) in enumerate(items):
            col = i % COLS
            row = i // COLS
            x = W - PAD - cw - col * (cw + GAP)  # چیدمان راست‌به‌چپ
            cy = y + row * (ch + GAP)
            d.rounded_rectangle([x + 3, cy + 4, x + cw + 3, cy + ch + 4], radius=26, fill=(232, 230, 242))
            d.rounded_rectangle([x, cy, x + cw, cy + ch], radius=26, fill=CARD, outline=LINE, width=2)

            path = os.path.join(ROOT, rel)
            if not os.path.exists(path):
                txt(d, (x + cw / 2, cy + th_max / 2), 'نیست', f_cap, MUTED, anchor='mm')
            else:
                th = Image.open(path).convert('RGBA')
                th.thumbnail((th_max, th_max), Image.LANCZOS)
                tx = int(x + (cw - th.width) / 2)
                ty = int(cy + 24 + (th_max - th.height) / 2)
                if needs_backing(th):  # آرم سفید/شفاف → روی زمینهٔ سبزآبی
                    tile = Image.new('RGBA', th.size, TEAL + (255,))
                    tile.alpha_composite(th)
                    img.paste(tile.convert('RGB'), (tx, ty))
                else:
                    img.paste(th, (tx, ty), th)

            txt(d, (x + cw / 2, cy + th_max + 46), caption, f_cap, INK, anchor='mm')

        y += grid_h(len(items)) + 26

    # ---- پانویس
    d.line([PAD, H - 96, W - PAD, H - 96], fill=LINE, width=2)
    txt(d, (W - PAD, H - 78), 'منبع: assets/ و web/icons/v4/  ·  مدیریار؛ دستیار مدیر مدرسه',
        f_foot, MUTED)
    d.text((PAD, H - 78), 'modiryar-app.vercel.app', font=f_foot, fill=TEAL)

    img.save(OUT, optimize=True)
    print(f'✓ پوستر: {OUT} ({img.size[0]}×{img.size[1]}, {os.path.getsize(OUT)//1024} کیلوبایت)')


if __name__ == '__main__':
    main()
