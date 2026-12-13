# راهنمای ویندوز — از صفر تا APK آمادهٔ بازار

مخصوص ویندوز ۱۰/۱۱. همهٔ دستورها را در **PowerShell** یا **Git Bash** می‌زنی (هر جا گفته شده).
ترتیب: الف (کلید) → ب (ابزارها) → پ (ساخت) → ت (پنل بازار).

---

## الف) انتقال کلید امضا (۵ دقیقه)

کلید امضا هویت برنامه در بازار است. فایل `bazaar-keystore-base64.txt` (همراه پروژه به تو داده شد)
فقط یک خط طولانی Base64 است.

### ۱) فایل را روی رایانه ذخیره کن
- فایل `bazaar-keystore-base64.txt` را از پنل فایل‌ها دانلود کن و در `C:\modiryar-build\` بگذار.

### ۲) تبدیل به فایل keystore — PowerShell
```powershell
cd C:\modiryar-build
$b64 = (Get-Content .\bazaar-keystore-base64.txt -Raw) -replace '\s',''
[IO.File]::WriteAllBytes("C:\modiryar-build\modiryar-release.keystore", [Convert]::FromBase64String($b64))
Get-Item .\modiryar-release.keystore | Select-Object Name, Length
```
باید `Length` حدود **2732** باشد. اگر خطا داد که متن Base64 معتبر نیست، یعنی کل خط کپی نشده؛
دوباره فایل را کامل انتخاب/کپی کن.

### ۳) بررسی اثر انگشت (مهم)
```powershell
& "C:\Program Files\Eclipse Adoptium\jdk-17*\bin\keytool.exe" -list -v `
  -keystore C:\modiryar-build\modiryar-release.keystore `
  -storepass "Modiryar1405Release!key" -alias modiryar | Select-String "SHA256"
```
باید ببینی:
```
SHA256: C6:45:F2:60:1D:16:38:23:90:22:98:37:31:06:C2:F0:D4:DF:E9:4A:41:4B:8F:39:BB:8D:88:EC:66:D0:4F:2D
```
> اگر `keytool` پیدا نشد، یعنی JDK هنوز نصب نیست → قدم ب. اگر مسیر JDK تو فرق دارد،
> `C:\Program Files\Eclipse Adoptium\` را در Explorer ببین و مسیر درست را بگذار.
> این مرحله را می‌توانی بعد از نصب JDK هم انجام دهی؛ خودِ فایل keystore همین حالا ساخته شده است.

### ۴) گذاشتن کلید در پروژه
```powershell
cd <مسیر پروژهٔ modiryar>
New-Item -ItemType Directory -Force keystore | Out-Null
Copy-Item C:\modiryar-build\modiryar-release.keystore keystore\
dir keystore
```
> پوشهٔ `keystore/` در `.gitignore` است ⇒ روی گیت‌هاب نمی‌رود. خوب است، این فایل رمز است.

### ۵) پشتیبان کلید (این کار را همین امروز بکن)
- یک کپی در **فلش‌مموری** و یک کپی در **فضای ابری خودت** (گوگل‌درایو/وان‌درایو) بگذار.
- رمز را در جایی امن (مثلاً یک یادداشت رمزدار) نگه دار.
- **اگر این فایل و رمز گم شود، دیگر نمی‌توانی نسخهٔ جدید مدیریار را در بازار منتشر کنی.**
- بعد از انتقال، `bazaar-keystore-base64.txt` را از `C:\modiryar-build\` پاک کن.

---

## ب) نصب ابزارها (یک‌بار، ۱۵ دقیقه)

### ۱) Node.js 20 یا بالاتر
```powershell
winget install OpenJS.NodeJS.LTS
```
بعد PowerShell را **ببند و باز کن** و: `node -v` → باید `v20.x` یا بالاتر بدهد.

### ۲) JDK 17
```powershell
winget install EclipseAdoptium.Temurin.17.JDK
```
مسیر معمول: `C:\Program Files\Eclipse Adoptium\jdk-17.0.x-hotspot\`

تنظیم `JAVA_HOME` (PowerShell — مسیر را با نسخهٔ خودت هم‌خوان کن):
```powershell
$jdk = (Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory | Where-Object Name -like "jdk-17*" | Select-Object -First 1).FullName
[Environment]::SetEnvironmentVariable("JAVA_HOME", $jdk, "User")
[Environment]::SetEnvironmentVariable("PATH", "$env:PATH;$jdk\bin", "User")
$env:JAVA_HOME = $jdk; $env:PATH = "$env:PATH;$jdk\bin"
java -version    # باید 17 باشد
```

### ۳) Git (همراهش Git Bash می‌آید)
```powershell
winget install Git.Git
```

### ۴) گرفتن پروژه و نصب وابستگی‌ها
در **Git Bash** (از منوی استارت باز کن):
```bash
cd /c/
git clone https://github.com/deathdealerai/modiryar.git
cd modiryar
npm install
mkdir -p keystore && cp /c/modiryar-build/modiryar-release.keystore keystore/
```

---

## پ) ساخت APK (۱۰ تا ۲۵ دقیقه)

در **Git Bash**، داخل پوشهٔ پروژه:
```bash
bash scripts/setup-android.sh          # نصب خودکار Android SDK (~۳ گیگ، یک‌بار)
source .env.android.sdk
bash scripts/build-bazaar-apk.sh
```

پایان موفق چنین است:
```
✓ zipalign انجام شد
✓ امضا معتبر است
  فایل:  dist-apk/modiryar-1.0.20-bazaar.apk (…)
  بسته:  ir.moallemaneha.modiryar · نسخه 1.0.20 (20)
```

### اگر خطا داد
| پیام | راه‌حل |
|---|---|
| `bash: command not found` | Git Bash را نصب کن و از همان استفاده کن (نه CMD). |
| `Java (JDK 17+) نصب نیست` | قدم ب/۲؛ بعد Git Bash را ببند و باز کن تا `JAVA_HOME` بخواند. |
| `unzip: command not found` | لازم نیست؛ اسکریپت خودش با `tar` باز می‌کند. |
| `Access is denied` / `Permission denied` | Git Bash را «Run as administrator» اجرا کن یا پروژه را در `C:\modiryar` بگذار (نه در Desktop/OneDrive). |
| `Java heap space` | `GRADLE_WORKERS=1 bash scripts/build-bazaar-apk.sh --arm64-only` |
| خیلی کند است | ویندوز دیفندر پوشهٔ `%USERPROFILE%\.gradle` و پوشهٔ پروژه را Exclude کن. |
| `No space left on device` | حداقل ۸ گیگ خالی لازم است. |

> راه جایگزین اگر خواستی هیچ‌چیز نصب نکنی: `README.md` → «راه ب) GitHub Actions».

---

## ت) پنل بازار

از `README.md` → «مرحلهٔ ۳» به بعد را دنبال کن. خلاصه:

1. [pishkhan.cafebazaar.ir](https://pishkhan.cafebazaar.ir) → ساخت حساب توسعه‌دهنده (حقیقی) → احراز هویت.
2. برنامهٔ جدید با نام بستهٔ **`ir.moallemaneha.modiryar`**.
3. آپلود `dist-apk\modiryar-1.0.20-bazaar.apk`.
4. متن‌ها و تصاویر از `store/bazaar/`: `listing-fa.md` · `icon-512.png` · `feature-graphic.png` · `screenshots\`
5. سیاست حریم خصوصی: `https://modiryar-app.vercel.app/privacy.html`
6. «ارسال برای بازبینی».

---

## برای نسخهٔ بعدی (۱٫۰٫۲۱)

1. در `app.json`: `"version": "1.0.21"` و `"versionCode": 21`
2. در `lib/updates.ts`: `APP_VERSION = '1.0.21'`
3. در `web/version.json`: `version` و `versionCode`
4. `npm test` (باید همه سبز باشد) → `bash scripts/build-bazaar-apk.sh`
5. در پنل بازار: «نسخهٔ جدید» → آپلود APK تازه. **همان کلید، همان رمز.**
