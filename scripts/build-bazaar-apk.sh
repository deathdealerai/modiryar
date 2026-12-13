#!/usr/bin/env bash
# =============================================================================
#  مدیریار — ساخت APK یونیورسال امضاشده برای کافه‌بازار (بدون EAS)
#
#  استفاده:
#     bash scripts/build-bazaar-apk.sh                 # arm64-v8a + armeabi-v7a
#     bash scripts/build-bazaar-apk.sh --arm64-only    # فقط arm64 (سریع‌تر)
#     bash scripts/build-bazaar-apk.sh --abi=arm64-v8a,armeabi-v7a,x86_64
#
#  پیش‌نیازها (یک‌بار):
#     • JDK 17 یا 21
#     • Android SDK (platform 36 + build-tools 36.0.0 + NDK 27.1.12297006)
#       export ANDROID_HOME=/path/to/android-sdk
#     • کلید امضا: /home/user/modiryar-keystore/modiryar-release.keystore (alias: modiryar)
#       یا متغیرهای MODIRYAR_STORE_FILE / MODIRYAR_STORE_PASSWORD / MODIRYAR_KEY_ALIAS / MODIRYAR_KEY_PASSWORD
#
#  چرا این اسکریپت؟ سهمیهٔ بیلد ابری EAS تمام شده بود و بازار APK
#  امضاشدهٔ تازه می‌خواهد. اینجا همان کلیدی که همیشه استفاده می‌شود به کار می‌رود،
#  پس امضای نسخه‌های بعدی بازار هم یکسان می‌ماند.
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ABI="armeabi-v7a,arm64-v8a"
for a in "$@"; do
  case "$a" in
    --arm64-only) ABI="arm64-v8a" ;;
    --abi=*) ABI="${a#*=}" ;;
    -h|--help) sed -n '2,24p' "${BASH_SOURCE[0]}" | sed 's/^#//'; exit 0 ;;
    *) echo "آرگومان ناشناخته: $a" >&2; exit 1 ;;
  esac
done

G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; B=$'\033[1m'; N=$'\033[0m'
ok() { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
die() { printf '  %s✗ %s%s\n' "$R$B" "$*" "$N" >&2; exit 1; }

[ -f .deploy.env ] && { set -a; . ./.deploy.env; set +a; }

export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/home/user/.cache/android-sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$ROOT/.gradle-home}"
[ -d "$ANDROID_HOME" ] || die "Android SDK پیدا نشد: $ANDROID_HOME"

VER="$(node -p "require('./app.json').expo.version")"
VCODE="$(node -p "require('./app.json').expo.android.versionCode")"
PKG="$(node -p "require('./app.json').expo.android.package")"
printf '\n%sمدیریار %s (versionCode %s) — APK بازار%s\n' "$B" "$VER" "$VCODE" "$N"

# نسخهٔ داخل build.gradle هم باید هم‌گام باشد (بیلد بدون prebuild انجام می‌شود)
GRADLE_FILE=android/app/build.gradle
if grep -q 'versionCode ' "$GRADLE_FILE"; then
  sed -i.bak -E "s/versionCode [0-9]+/versionCode $VCODE/; s/versionName \"[^\"]+\"/versionName \"$VER\"/" "$GRADLE_FILE"
  rm -f "$GRADLE_FILE.bak"
  ok "versionCode/versionName در build.gradle هم‌گام شد"
fi

printf '\n%s[۱] بررسی کلید امضا%s\n' "$B" "$N"
KS="${MODIRYAR_STORE_FILE:-/home/user/modiryar-keystore/modiryar-release.keystore}"
[ -f "$KS" ] || die "کلید امضا پیدا نشد: $KS"
ok "کلید: $KS"

printf '\n%s[۲] ساخت ABI: %s%s\n' "$B" "$ABI" "$N"
cd android
./gradlew :app:assembleRelease \
  -PreactNativeArchitectures="$ABI" \
  -Pandroid.enableMinifyInReleaseBuilds=true \
  --no-daemon --max-workers="${GRADLE_WORKERS:-2}" --console=plain
cd "$ROOT"

APK_SRC="android/app/build/outputs/apk/release/app-release.apk"
[ -f "$APK_SRC" ] || die "خروجی APK پیدا نشد: $APK_SRC"

printf '\n%s[۳] مرتب‌سازی و تأیید امضا%s\n' "$B" "$N"
APKSIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
ZIPALIGN="$ANDROID_HOME/build-tools/36.0.0/zipalign"
mkdir -p dist-apk
OUT="dist-apk/modiryar-$VER-bazaar.apk"
cp "$APK_SRC" "$OUT"
if [ -x "$ZIPALIGN" ]; then "$ZIPALIGN" -f -p 4 "$OUT" "$OUT.aligned" && mv "$OUT.aligned" "$OUT"; ok "zipalign انجام شد"; fi
if [ -x "$APKSIGNER" ]; then
  "$APKSIGNER" verify --print-certs "$OUT" | head -6 || die "امضا معتبر نیست"
  ok "امضا معتبر است"
else
  printf '  %s!%s apksigner پیدا نشد؛ امضا را دستی بررسی کن\n' "$Y" "$N"
fi

SIZE="$(du -h "$OUT" | cut -f1)"
printf '\n%sآماده است%s\n' "$B$G" "$N"
printf '  فایل: %s (%s)\n' "$OUT" "$SIZE"
printf '  بستهٔ برنامه: %s · نسخه: %s (%s)\n' "$PKG" "$VER" "$VCODE"
printf '  sha256: %s\n' "$(sha256sum "$OUT" | cut -d' ' -f1)"
printf '  بارگذاری در: https://pishkhan.cafebazaar.ir\n'
printf '  راهنمای کامل: store/bazaar/README.md\n\n'
