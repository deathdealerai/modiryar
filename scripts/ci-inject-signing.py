#!/usr/bin/env python3
# =============================================================================
#  مدیریار — تزریق کلید امضا در android/app/build.gradle (مخصوص CI)
#
#  چرا؟ `npx expo prebuild` هر بار پوشهٔ android/ را از قالب تازه می‌سازد و در آن
#  buildTypes.release با «کلید دیباگ» امضا می‌شود. یعنی APK ساخته‌شده در CI
#  امضای درست نداشت و روی گوشی‌هایی که نسخهٔ بازار را نصب کرده‌اند نصب نمی‌شد.
#  این اسکریپت پیش از ساخت، بلوک signingConfigs.release را از متغیرهای محیطی
#  (Secretهای گیت‌هاب) تزریق می‌کند و release را به آن وصل می‌کند.
#
#  استفاده:
#     MODIRYAR_STORE_FILE=... MODIRYAR_STORE_PASSWORD=... \
#     MODIRYAR_KEY_ALIAS=... MODIRYAR_KEY_PASSWORD=... \
#     python3 scripts/ci-inject-signing.py [مسیر build.gradle]
#
#  هیچ رمز یا مسیری در فایل نوشته نمی‌شود؛ همه از env خوانده می‌شوند.
# =============================================================================
import os
import re
import sys

GRADLE = sys.argv[1] if len(sys.argv) > 1 else 'android/app/build.gradle'

BLOCK = """
        release {
            // تزریق‌شده توسط scripts/ci-inject-signing.py — مقادیر فقط از محیط می‌آیند
            def _ks = System.getenv('MODIRYAR_STORE_FILE')
            def _sp = System.getenv('MODIRYAR_STORE_PASSWORD')
            def _ka = System.getenv('MODIRYAR_KEY_ALIAS')
            def _kp = System.getenv('MODIRYAR_KEY_PASSWORD')
            if (_ks == null || _ks.trim().isEmpty()) {
                throw new GradleException('MODIRYAR_STORE_FILE تنظیم نشده است')
            }
            if (_kp == null || _kp.trim().isEmpty()) {
                _kp = _sp
            }
            storeFile file(_ks)
            storePassword _sp
            keyAlias _ka
            keyPassword _kp
        }
"""


def main() -> int:
    src = open(GRADLE, encoding='utf-8').read()

    if 'signingConfigs.release' in src and 'MODIRYAR_STORE_FILE' in src:
        print('  ✓ از قبل تزریق شده است')
        return 0

    # ۱) بلوک signingConfigs → افزودن release در ابتدای آن
    m = re.search(r'signingConfigs\s*\{', src)
    if not m:
        print('  ✗ بلوک signingConfigs در build.gradle پیدا نشد', file=sys.stderr)
        return 1
    src = src[:m.end()] + BLOCK + src[m.end():]

    # ۲) buildTypes.release → وصل‌کردن به signingConfigs.release
    bt = re.search(r'buildTypes\s*\{', src)
    if not bt:
        print('  ✗ بلوک buildTypes پیدا نشد', file=sys.stderr)
        return 1
    rel = re.search(r'release\s*\{', src[bt.end():])
    if not rel:
        print('  ✗ بلوک release در buildTypes پیدا نشد', file=sys.stderr)
        return 1
    start = bt.end() + rel.end()
    seg = src[start:]
    seg2, n = re.subn(r'signingConfig\s+signingConfigs\.debug', 'signingConfig signingConfigs.release', seg, count=1)
    if n == 0:
        print('  ✗ خط signingConfig در buildTypes.release پیدا نشد', file=sys.stderr)
        return 1
    src = src[:start] + seg2

    open(GRADLE, 'w', encoding='utf-8').write(src)
    alias = os.environ.get('MODIRYAR_KEY_ALIAS') or '(از Secret)'
    print(f'  ✓ امضای release به signingConfigs.release وصل شد (alias: {alias})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
