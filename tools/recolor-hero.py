#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
مدیریار — ساخت نسخه‌های رنگی تصویرسازی داشبورد (hero-school) هم‌راه با تم/آواتار.

چرا؟ تصویر `assets/hero-school.png` بنفش/نیلی است. هر آواتار یک تم رنگی دارد
(فیروزه‌ای، آبی، سبز، کهربایی، ارغوانی، آلویی، رز) و دارک‌مود هم جدا. این ابزار
از همان تصویر مادر، ۱۴ نسخه می‌سازد: ۷ رنگ × (روشن/تیره).

قاعدهٔ رنگ‌آمیزی: فقط خانوادهٔ آبی‌بنفش/نیلی/یاسی (hue ۲۲۸–۲۹۲) به hue تم
چرخانده می‌شود؛ سبزِ گلدان‌ها و کهرباییِ پنجره‌ها دست‌نخورده می‌مانند تا
تصویر «مدرسه» بماند، نه لکه‌رنگ.

اجرا:
    python3 tools/recolor-hero.py                 # ساخت هر ۱۴ نسخه
    python3 tools/recolor-hero.py --sheet out.png # + برگهٔ بازبینی چشمی
"""
import os
import sys
import argparse
import colorsys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'hero-school.png')
OUT_DIR = os.path.join(ROOT, 'assets', 'hero')
SIZE = 288          # نمایش ۱۲۲×۱۲۲ ⇒ ~۲٫۴× برای صفحهٔ پرچگالی
BRAND_LO, BRAND_HI = 228, 292

# (نام، hue هدف) — یکی برای هر تم/آواتار
HUES = [
    ('teal', 183),      # مدیر آقا (تم اصلی) + معلم متفکر + نومعلم بانو
    ('blue', 221),      # آقای جدی
    ('green', 145),     # معلم مجرب آقا
    ('amber', 27),      # خانم متفکر + نومعلم آقا
    ('magenta', 295),   # مدیر خانم
    ('plum', 319),      # معلم مجرب بانو
    ('rose', 339),      # خانم جدی
]


def shift(im: Image.Image, hue: float, dark: bool) -> Image.Image:
    out = Image.new('RGBA', im.size)
    src = im.load()
    dst = out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = src[x, y]
            if a == 0:
                dst[x, y] = (r, g, b, a)
                continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            hd = h * 360
            if BRAND_LO <= hd <= BRAND_HI and s > 0.03:
                nh, ns = hue / 360, s * (0.88 if dark else 0.96)
                nl = (0.085 + (1 - l) * 0.50) if dark else l
            else:
                nh, ns = h, s * (0.85 if dark else 1.0)
                nl = l * 0.88 if dark else l
            r2, g2, b2 = colorsys.hls_to_rgb(nh, max(0.0, min(1.0, nl)), max(0.0, min(1.0, ns)))
            dst[x, y] = (round(r2 * 255), round(g2 * 255), round(b2 * 255), a)
    return out.resize((SIZE, SIZE), Image.LANCZOS)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheet', help='برگهٔ بازبینی بنویس (مسیر PNG)')
    a = ap.parse_args()
    if not os.path.exists(SRC):
        print('✗ تصویر مادر پیدا نشد:', SRC)
        return 1
    os.makedirs(OUT_DIR, exist_ok=True)
    src = Image.open(SRC).convert('RGBA')
    made = []
    for name, hue in HUES:
        for mode, dark in (('light', False), ('dark', True)):
            p = os.path.join(OUT_DIR, f'hero-{name}-{mode}.png')
            shift(src, hue, dark).save(p, optimize=True)
            made.append(p)
            print(f'  ✓ {os.path.relpath(p, ROOT)}  ({os.path.getsize(p)//1024} KB)')
    if a.sheet:
        cell, pad = SIZE, 10
        sheet = Image.new('RGB', (len(HUES) * (cell + pad) + pad, 2 * (cell + 26) + pad), (250, 250, 250))
        d = ImageDraw.Draw(sheet)
        for i, (name, hue) in enumerate(HUES):
            for j, mode in enumerate(('light', 'dark')):
                tile = Image.open(os.path.join(OUT_DIR, f'hero-{name}-{mode}.png')).convert('RGBA')
                bg = Image.new('RGBA', (cell, cell), (255, 255, 255, 255) if mode == 'light' else (16, 34, 36, 255))
                bg.alpha_composite(tile)
                x, y = pad + i * (cell + pad), pad + j * (cell + 26)
                sheet.paste(bg.convert('RGB'), (x, y))
                d.text((x + 4, y + cell + 6), f'{name} · {mode}', fill=(20, 20, 20))
        sheet.save(a.sheet)
        print('  برگهٔ بازبینی:', a.sheet)
    print(f'\n{len(made)} نسخه ساخته شد.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
