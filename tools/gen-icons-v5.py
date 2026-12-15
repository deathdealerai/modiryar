#!/usr/bin/env python3
# =============================================================================
#  مدیریار — ساخت همهٔ اندازه‌های آیکون/لوگو از یک تصویر مادر
#
#  چرا؟ لوگوی برنامه یک منبع دارد (`assets/icon-source.png`) و بقیه فقط مشتق‌اند.
#  با این اسکریپت، تعویض لوگو = گذاشتن تصویر تازه و اجرای همین فایل.
#
#  استفاده:
#     python3 tools/gen-icons-v5.py                      # از assets/icon-source.png
#     python3 tools/gen-icons-v5.py --src path/to/new.png
#
#  خروجی‌ها:
#     assets/icon.png 1024 · assets/adaptive-icon.png 1024 · assets/favicon.png 48
#     assets/splash.png 1024 · assets/logo-transparent.png 760×504 (گوشه‌گرد، شفاف)
#     assets/android-icon-{foreground,background}.png 1024
#     web/icons/v4/* (۱۶ فایل: ۱۶ تا ۵۱۲ + apple-touch + maskable)
#     store/bazaar/icon-512.png · store/bazaar/feature-graphic.png 1024×500
# =============================================================================
import argparse
import os

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SRC = os.path.join(ROOT, 'assets', 'icon-source.png')

WEB_SIZES = [16, 32, 48, 64, 96, 128, 152, 167, 180, 192, 256, 384, 512]


def rp(*parts):
    return os.path.join(ROOT, *parts)


def load(src):
    im = Image.open(src).convert('RGBA')
    side = min(im.size)
    if im.size[0] != im.size[1]:
        # وسط‌بری به مربع
        left = (im.size[0] - side) // 2
        top = (im.size[1] - side) // 2
        im = im.crop((left, top, left + side, top + side))
    return im


def bg_color(im):
    """رنگ پس‌زمینهٔ لوگو را از حاشیهٔ تصویر می‌گیرد (برای آیکون تطبیقی و اسپلش)."""
    w, h = im.size
    pts = [(3, 3), (w - 4, 3), (3, h - 4), (w - 4, h - 4), (w // 2, 3), (w // 2, h - 4)]
    px = [im.getpixel(p) for p in pts]
    r = sum(p[0] for p in px) // len(px)
    g = sum(p[1] for p in px) // len(px)
    b = sum(p[2] for p in px) // len(px)
    return (r, g, b)


def flat(im, size, bg=None):
    """مربع صاف (بدون شفافیت) — برای آیکون برنامه و فاوآیکون."""
    out = im.resize((size, size), Image.LANCZOS)
    if bg is None:
        return out.convert('RGB')
    canvas = Image.new('RGB', (size, size), bg)
    canvas.paste(out, (0, 0), out if out.mode == 'RGBA' else None)
    return canvas


def rounded(im, size, radius_ratio=0.22, pad_ratio=1.0):
    """تصویر با گوشه‌های گرد روی بوم شفاف."""
    inner = int(size * pad_ratio)
    art = im.resize((inner, inner), Image.LANCZOS)
    mask = Image.new('L', (inner, inner), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, inner - 1, inner - 1],
                                           radius=int(inner * radius_ratio), fill=255)
    art.putalpha(mask)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.paste(art, ((size - inner) // 2, (size - inner) // 2), art)
    return canvas


def art_on(size, bg, im, scale):
    """لوگو با اندازهٔ scale روی پس‌زمینهٔ رنگی (آیکون تطبیقی/ماسک‌دار)."""
    canvas = Image.new('RGBA', (size, size), bg + (255,))
    inner = int(size * scale)
    art = im.resize((inner, inner), Image.LANCZOS)
    canvas.paste(art, ((size - inner) // 2, (size - inner) // 2), art)
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=DEFAULT_SRC)
    ap.add_argument('--keep-logo', action='store_true', help='logo-transparent.png را دست نزن')
    ap.add_argument('--keep-splash', action='store_true', help='splash.png را دست نزن')
    a = ap.parse_args()
    src = a.src if os.path.isabs(a.src) else os.path.join(ROOT, a.src)
    im = load(src)
    bg = bg_color(im)
    print(f'منبع: {src} ({im.size[0]}×{im.size[1]}) · رنگ پس‌زمینه: #{bg[0]:02X}{bg[1]:02X}{bg[2]:02X}')

    # ۱) آیکون برنامه و آیکون تطبیقی قدیمی
    flat(im, 1024).save(rp('assets/icon.png'))
    flat(im, 1024).save(rp('assets/adaptive-icon.png'))

    # ۲) فاوآیکون
    flat(im, 48).save(rp('assets/favicon.png'))

    # ۳) اسپلش (لوگوی گوشه‌گرد روی بوم شفاف؛ پس‌زمینهٔ اسپلش در app.json رنگ می‌خورد)
    if not a.keep_splash:
        rounded(im, 1024, 0.2).save(rp('assets/splash.png'))

    # ۴) لوگوی شفاف داخل برنامه (کشو و اسپلش درون‌برنامه‌ای) — نسبت ۷۶۰×۵۰۴ حفظ می‌شود
    if a.keep_logo:
        inner = 0
    if not a.keep_logo:
        art = im.resize((inner, inner), Image.LANCZOS)
        mask = Image.new('L', (inner, inner), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, inner - 1, inner - 1], radius=int(inner * 0.22), fill=255)
        art.putalpha(mask)
        canvas = Image.new('RGBA', (760, 504), (0, 0, 0, 0))
        canvas.paste(art, ((760 - inner) // 2, (504 - inner) // 2), art)
        canvas.save(rp('assets/logo-transparent.png'))

    # ۵) آیکون تطبیقی اندروید
    art_on(1024, bg, im, 0.76).save(rp('assets/android-icon-foreground.png'))
    Image.new('RGB', (1024, 1024), bg).save(rp('assets/android-icon-background.png'))
    # مونوکروم: فقط شکل سفید آرم (روشنایی به‌عنوان ماسک)
    g = im.convert('L')
    mask = g.point(lambda v: 255 if v > 170 else 0)
    mono = Image.new('RGBA', g.size, (255, 255, 255, 0))
    mono.putalpha(mask)
    mono.resize((1024, 1024), Image.LANCZOS).save(rp('assets/android-icon-monochrome.png'))

    # ۶) آیکون‌های وب (manifest + apple-touch + maskable)
    wdir = rp('web', 'icons', 'v4')
    os.makedirs(wdir, exist_ok=True)
    for s in WEB_SIZES:
        flat(im, s).save(os.path.join(wdir, f'icon-{s}.png'))
    flat(im, 180).save(os.path.join(wdir, 'apple-touch-icon.png'))
    for s in (192, 512):
        art_on(s, bg, im, 0.8).convert('RGB').save(os.path.join(wdir, f'maskable-{s}.png'))

    # ۷) فروشگاه
    flat(im, 512).save(rp('store', 'bazaar', 'icon-512.png'))
    fg = Image.new('RGB', (1024, 500), bg)
    tile = im.resize((340, 340), Image.LANCZOS)
    m = Image.new('L', (340, 340), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, 339, 339], radius=76, fill=255)
    tile.putalpha(m)
    fg.paste(tile, (76, 80), tile)
    # هالهٔ نرم پشت لوگو تا بنر خالی به‌نظر نرسد
    glow = Image.new('RGB', (1024, 500), bg)
    d = ImageDraw.Draw(glow)
    d.ellipse([560, -140, 1180, 640], fill=tuple(min(255, c + 26) for c in bg))
    glow = glow.filter(ImageFilter.GaussianBlur(60))
    glow.paste(fg, (0, 0), Image.new('L', (1024, 500), 0))
    out = Image.composite(fg, glow, Image.new('L', (1024, 500), 255))
    out.save(rp('store', 'bazaar', 'feature-graphic.png'))

    print('✓ همهٔ آیکون‌ها ساخته شد')


if __name__ == '__main__':
    main()
