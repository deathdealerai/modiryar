# ساخت APK اندروید روی گیت‌هاب — راهنمای فعال‌سازی

هدف: هر بار که تگ می‌زنی (یا دستی Run می‌کنی)، گیت‌هاب APK **امضاشدهٔ** بازار را
می‌سازد و از همان‌جا دانلود می‌کنی. کلید امضا فقط در Secret است و در مخزن نمی‌آید.

---

## وضعیت فعلی (چیزی که آماده است و چیزی که مانده)

| قطعه | وضعیت |
|---|---|
| ورک‌فلوی ساخت (۱۴ گام) | ✅ نوشته شد: `.github/workflows/bazaar-apk.yml` (منبع: `BAZAAR-WORKFLOW-pending.yml`) |
| تزریق امضای release در `build.gradle` | ✅ `scripts/ci-inject-signing.py` — روی قالب تازهٔ prebuild آزموده شد |
| خواندن اثر انگشت گواهی APK | ✅ `scripts/apk-cert-sha256.py` — روی APK واقعی ۱٫۰٫۱۰ آزموده شد |
| Variable دروازهٔ امضا | ✅ `EXPECTED_CERT_SHA256 = 30:C9:00:56:…:0D:8C` (اثر انگشت نسخهٔ منتشرشده) |
| Secretهای چهارگانه | ⚠️ نام‌ها در مخزن وجود دارند، ولی محتوایشان از بیرون قابل خواندن نیست |
| **فعال‌شدن ورک‌فلو** | ⛔ توکن فعلی مجوز `workflow` ندارد (پاسخ API: 404) — یک قدم دستی لازم است |

---

## قدم ۱ — ورک‌فلو را در مخزن بگذار (یک‌بار)

توکن فعلی فقط `repo` است و گیت‌هاب اجازهٔ نوشتن فایل داخل `.github/workflows/` را
به آن نمی‌دهد. دو راه:

**راه الف — از مرورگر (۳۰ ثانیه، بدون توکن تازه)**
1. برو به `https://github.com/deathdealerai/modiryar/new/main/.github/workflows`
2. نام فایل: `bazaar-apk.yml`
3. محتوای `BAZAAR-WORKFLOW-pending.yml` را کامل کپی کن و در کادر بچسبان
4. «Commit changes»

**راه ب — توکن با مجوز workflow**
یک PAT بساز که علاوه بر `repo` مجوز `workflow` هم داشته باشد و به من بده (یا خودت
`bash tools/install-workflows.sh` را بزن و push کن).

> بررسی سریع درستی: بعد از کامیت، در تب **Actions** باید «APK اندروید (بازار)» را ببینی.

## قدم ۲ — کلید امضا را در Secret بگذار

کلیدی که باید استفاده شود، **همان کلیدی است که نسخهٔ منتشرشده با آن امضا شده**:
`30:C9:00:56:7E:74:79:45:CF:44:E3:E9:E2:18:24:30:A1:7B:09:C6:54:55:5B:FC:28:1C:97:32:B7:32:0D:8C`

این کلید در expo.dev ساخته شده: expo.dev → پروژهٔ modiryar → Credentials → Android → *Download keystore*.
(کلید یدکی داخل سندباکس، اثر انگشت `C6:45:F2:…:4F:2D` دارد و کلید میزکار تو
`85:F0:26:…:E2:D5`؛ **هیچ‌کدام** کلید منتشرشده نیستند — با آن‌ها APK ساخته شود،
بازار به‌روزرسانی را رد می‌کند.)

بعد یکی از این دو:

```bash
# الف) اسکریپت (توصیه‌شده) — کلید را می‌خواند، رمز می‌کند، Secret می‌گذارد
pip install pynacl
python3 tools/set-signing-secrets.py --keystore /path/to/modiryar-release.keystore \
        --alias <alias> --expected 30:C9:00:56:7E:74:79:45:CF:44:E3:E9:E2:18:24:30:A1:7B:09:C6:54:55:5B:FC:28:1C:97:32:B7:32:0D:8C
```

```text
# ب) پنل گیت‌هاب → Settings → Secrets and variables → Actions
KEYSTORE_BASE64    = base64 فایل .keystore   (base64 -w0 file.keystore)
KEYSTORE_PASSWORD  = رمز مخزن کلید
KEY_ALIAS          = نام کلید در مخزن
KEY_PASSWORD       = رمز کلید (اگر یکی است، همان رمز مخزن)
```

## قدم ۳ — ساخت

Actions → **APK اندروید (بازار)** → Run workflow:
- `abi` = `arm64-v8a,armeabi-v7a` (پیش‌فرض)
- `sign` = `release`

پایان کار: از بخش Artifact فایل `modiryar-apk-release` را دانلود کن → داخلش
`modiryar-1.2.0-bazaar.apk` و `SHA256-1.2.0.txt`.

سپس در [پنل بازار](https://pishkhan.cafebazaar.ir) → «نسخهٔ جدید» → همین APK را بارگذاری کن.

---

## چرا این‌طور ساخته شد (دو تله‌ای که بسته شد)

1. **تلهٔ کلید دیباگ:** `npx expo prebuild` هر بار `android/` را از قالب تازه می‌سازد و
   در آن `buildTypes.release` با `signingConfigs.debug` امضا می‌شود. یعنی APK «release»
   ساخته می‌شد که کلید امضایش با کلید بازار یکی نبود و روی گوشی‌های نصب‌شده نصب نمی‌شد.
   `scripts/ci-inject-signing.py` پیش از ساخت، `signingConfigs.release` را از متغیرهای
   محیطی تزریق می‌کند و release را به آن وصل می‌کند.
2. **تلهٔ کلید اشتباه:** اگر Secret اشتباه باشد، هیچ خطایی دیده نمی‌شد و APK با امضای
   غلط به بازار می‌رفت. گام «بررسی اثر انگشت گواهی» گواهی APK ساخته‌شده را می‌خواند و با
   `EXPECTED_CERT_SHA256` مقایسه می‌کند؛ ناهمخوانی = شکست کار، پیش از هر بارگذاری.

## آزمون خط تولید بدون کلید

Run workflow با `sign = debug`: APK دیباگ می‌سازد (نامش
`…-DEBUG-do-not-upload.apk`) تا مطمئن شوی زنجیرهٔ نصب/prebuild/کامپایل سالم است.
این فایل **قابل انتشار در بازار نیست**.

## اگر ساخت شکست خورد

| نشانه | معنا | کار |
|---|---|---|
| `کلید امضا تنظیم نشده` | `KEYSTORE_BASE64` خالی است | قدم ۲ |
| `کلید باز نشد` | رمز یا alias غلط | `KEYSTORE_PASSWORD` / `KEY_ALIAS` را درست کن |
| `امضای نامنطبق` | کلید در Secret، کلید منتشرشده نیست | کلید EAS را از expo.dev بگیر و Secret را عوض کن |
| خطای Gradle در `compileSdk` | نسخهٔ SDK نصب نشده | گام «نصب اجزای لازم Android SDK» را با نسخهٔ درست به‌روز کن |
