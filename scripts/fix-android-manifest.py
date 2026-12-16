#!/usr/bin/env python3
# =============================================================================
#  مدیریار — اصلاح مانیفست اندروید پس از prebuild
#
#  چرا؟ `expo prebuild` مانیفست را از صفر می‌سازد و تنظیم‌های دستی پروژه را
#  برمی‌گرداند به پیش‌فرض کتابخانه‌ها (مثلاً maxSdkVersion حافظه ۳۲ می‌شود و
#  allowBackup ممکن است روشن بماند). این اسکریپت پس از هر prebuild همان سیاست
#  «کمینهٔ مجوزها» را دوباره اعمال می‌کند — هم در CI، هم در بیلد محلی.
#
#  استفاده:
#     python3 scripts/fix-android-manifest.py [مسیر AndroidManifest.xml]
# =============================================================================
import re
import sys

PATH = sys.argv[1] if len(sys.argv) > 1 else 'android/app/src/main/AndroidManifest.xml'

# مجوزهای حافظهٔ قدیمی: از اندروید ۱۳ (API 33) با مجوزهای READ_MEDIA_* جایگزین شده‌اند
# ⇒ سقف باید ۳۲ باشد، نه ۲۸ (تست «مجوزهای کمینه» همین را می‌سنجد)
LEGACY_STORAGE = ('READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE')


def set_max_sdk(src: str, perm: str) -> str:
    pat = re.compile(
        r'<uses-permission[^>]*android:name="android\.permission\.' + perm + r'"[^>]*/>')
    m = pat.search(src)
    line = ('<uses-permission android:name="android.permission.' + perm +
            '" android:maxSdkVersion="32" tools:replace="android:maxSdkVersion"/>')
    if m:
        return src[:m.start()] + line + src[m.end():]
    # نبود → بعد از اینترنت درج شود
    anchor = re.search(r'<uses-permission[^>]*android\.permission\.INTERNET"[^>]*/>', src)
    if anchor:
        return src[:anchor.end()] + '\n    ' + line + src[anchor.end():]
    return src.replace('<application', line + '\n    <application', 1)


def main() -> int:
    src = open(PATH, encoding='utf-8').read()
    before = src

    for perm in LEGACY_STORAGE:
        src = set_max_sdk(src, perm)

    # پشتیبان ابری سیستم خاموش بماند
    app = re.search(r'<application[^>]*>', src)
    if app:
        tag = app.group(0)
        if 'android:allowBackup=' in tag:
            new = re.sub(r'android:allowBackup="(true|false)"', 'android:allowBackup="false"', tag)
        else:
            new = tag[:-1] + ' android:allowBackup="false">'
        src = src[:app.start()] + new + src[app.end():]

    if src == before:
        print('  ✓ مانیفست از قبل درست بود')
        return 0
    open(PATH, 'w', encoding='utf-8').write(src)
    print('  ✓ مانیفست اصلاح شد: maxSdkVersion=32 برای حافظه · allowBackup=false')
    return 0


if __name__ == '__main__':
    sys.exit(main())
