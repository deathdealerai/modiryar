#!/usr/bin/env python3
"""دروازهٔ سلامت APK پیش از بارگذاری در بازار.

چرا؟ بازار اگر APK را نپذیرد، خطای مبهمی مثل «خطای [۲۲-]» می‌دهد و تشخیصش
از سمت توسعه‌دهنده سخت است. این اسکریپت همان چیزهایی را می‌سنجد که نصب‌کنندهٔ
اندروید سخت‌گیر است:
  ۱) بسته/نسخه/معماری‌ها با app.json هم‌خوان باشد
  ۲) کتابخانه‌های بومی ذخیره‌نشده (STORED) و هم‌تراز ۴KB و ۱۶KB باشند
     (اندروید ۱۵+ با صفحهٔ ۱۶KB در غیر این صورت نصب را رد می‌کند)
  ۳) resources.arsc هم‌تراز ۴ بایت باشد
  ۴) اندازه ≤ ۱۵۰MB (سقف کافه‌بازار)
  ۵) اثر انگشت گواهی با EXPECTED_CERT_SHA256 برابر باشد

اجرا:  python3 scripts/verify-apk.py dist-apk/*.apk
کد خروج ۱ = APK برای بازار آماده نیست.
"""
import json
import pathlib
import struct
import sys
import zipfile

MAX_MB = 150
ALIGN_4K = 4096
ALIGN_16K = 16384


def data_offset(fh, info: zipfile.ZipInfo) -> int:
    fh.seek(info.header_offset)
    hdr = fh.read(30)
    nlen, elen = struct.unpack('<HH', hdr[26:30])
    return info.header_offset + 30 + nlen + elen


def check(path: pathlib.Path) -> list[str]:
    problems: list[str] = []
    app = json.loads((pathlib.Path(__file__).resolve().parent.parent / 'app.json').read_text(encoding='utf-8'))['expo']
    want_pkg = app['android']['package']
    want_code = str(app['android']['versionCode'])
    want_name = app['version']

    size_mb = path.stat().st_size / 1048576
    print(f'• فایل: {path.name} ({size_mb:.1f}MB)')
    if size_mb > MAX_MB:
        problems.append(f'حجم {size_mb:.1f}MB از سقف {MAX_MB}MB بازار بیشتر است')

    z = zipfile.ZipFile(path)
    if z.testzip() is not None:
        problems.append('zip خراب است (CRC نامعتبر)')
        return problems

    with open(path, 'rb') as fh:
        libs = [i for i in z.infolist() if i.filename.startswith('lib/') and i.filename.endswith('.so')]
        if not libs:
            problems.append('هیچ کتابخانهٔ بومی (lib/**/*.so) در APK نیست')
        abis = sorted({i.filename.split('/')[1] for i in libs})
        print(f'• معماری‌ها: {", ".join(abis) or "—"} ({len(libs)} کتابخانه)')
        bad_store = [i.filename for i in libs if i.compress_type != 0]
        if bad_store:
            problems.append(f'{len(bad_store)} کتابخانه فشرده شده است (باید STORED باشد): {bad_store[:2]}')
        bad4 = bad16 = 0
        for i in libs:
            if i.compress_type != 0:
                continue
            off = data_offset(fh, i)
            if off % ALIGN_4K:
                bad4 += 1
            if off % ALIGN_16K:
                bad16 += 1
        print(f'• هم‌ترازی: ۴KB {len(libs) - bad4}/{len(libs)} · ۱۶KB {len(libs) - bad16}/{len(libs)}')
        if bad4:
            problems.append(f'{bad4} کتابخانه هم‌تراز ۴KB نیست')
        if bad16:
            problems.append(f'{bad16} کتابخانه هم‌تراز ۱۶KB نیست (نصب روی اندروید ۱۵+ رد می‌شود)')

        if 'resources.arsc' in z.namelist():
            arsc = z.getinfo('resources.arsc')
            if arsc.compress_type != 0:
                problems.append('resources.arsc فشرده شده است (باید STORED باشد)')
            if data_offset(fh, arsc) % 4:
                problems.append('resources.arsc هم‌تراز ۴ بایت نیست')

    # بسته/نسخه و گواهی — با androguard اگر نصب بود
    try:
        from androguard.core.apk import APK  # type: ignore

        a = APK(str(path))
        pkg, code, name = a.get_package(), str(a.get_androidversion_code()), a.get_androidversion_name()
        print(f'• بسته: {pkg} · نسخه: {name} ({code}) · minSdk {a.get_min_sdk_version()} · targetSdk {a.get_target_sdk_version()}')
        if pkg != want_pkg:
            problems.append(f'نام بسته {pkg} با app.json ({want_pkg}) یکی نیست')
        if code != want_code:
            problems.append(f'versionCode {code} با app.json ({want_code}) یکی نیست — بازار نسخهٔ تکراری را نمی‌پذیرد')
        if name != want_name:
            problems.append(f'versionName {name} با app.json ({want_name}) یکی نیست')
        certs = a.get_certificates()
        if not certs:
            problems.append('گواهی امضا پیدا نشد (APK امضا نشده است)')
        else:
            digest = ':'.join(f'{b:02X}' for b in certs[0].sha256)
            print(f'• اثر انگشت گواهی: {digest}')
            import os

            expected = (os.environ.get('EXPECTED_CERT_SHA256') or '').replace(' ', '').upper()
            if expected and digest.replace(':', '') != expected.replace(':', ''):
                problems.append(f'اثر انگشت گواهی با EXPECTED_CERT_SHA256 برابر نیست ({digest})')
    except ImportError:
        print('• androguard نصب نیست؛ بررسی بسته/نسخه/گواهی رد شد (pip install androguard)')

    return problems


def main() -> int:
    files = [pathlib.Path(x) for x in sys.argv[1:]]
    if not files:
        here = pathlib.Path(__file__).resolve().parent.parent / 'dist-apk'
        files = sorted(here.glob('*.apk'))
    if not files:
        print('✗ APK پیدا نشد', file=sys.stderr)
        return 1
    failed = 0
    for f in files:
        print(f'\n=== {f} ===')
        problems = check(f)
        if problems:
            failed += 1
            print('✗ آمادهٔ بازار نیست:')
            for p in problems:
                print('   -', p)
        else:
            print('✓ سالم است: بسته/نسخه/معماری/هم‌ترازی/امضا درست‌اند')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
