# مدیریار — بستهٔ نصب چندسکویی (نسخهٔ ۱٫۰٫۱)

## 🚀 نشانی زنده و نصب فوری

**<https://modiryar-app.vercel.app>**

| سکو | نصب |
|---|---|
| **اندروید** | نشانی را در Chrome باز کن → ⋮ → «نصب برنامه» |
| **iOS** | در Safari → Share → **Add to Home Screen** |
| **ویندوز** | در Edge/Chrome → ⋯ → «برنامه‌ها» → **نصب این سایت** |
| **وب** | همان لینک؛ بدون نصب هم کامل کار می‌کند |

نسخهٔ وب کامل **آفلاین** است (سرویس‌ورکر + manifest + آیکون‌ها).

## در این نسخه چه چیزی اصلاح شد؟

1. **آیکون تمام‌لبه:** حاشیهٔ ۱۵٪ دور آیکون حذف شد؛ طرح ۱٫۱۲× بزرگ شد تا زیر ماسک دایره/مربع‌گرد/سوپرالیپس **هیچ فضای خالی** نماند. جزئیات در `ICON-FIX.md`.
2. **فونت آیکون‌ها روی Vercel:** مسیر `assets/node_modules/...` توسط هاست آپلود نمی‌شد (۴۰۴)؛ آینهٔ `assets/fonts-expo/` + rewrite در `vercel.json` اضافه شد.
3. **پشتیبان‌گیری چندسکویی:** ذخیره در Downloads، بازیابی از فایل، اشتراک برنامه و اشتراک بک‌آپ روی وب/اندروید/iOS/ویندوز.

## ساختار بسته

```
modiryar-1.0.1/
├─ web/                 همان نسخه‌ای که روی Vercel منتشر شده
├─ source/              کد کامل پروژه (بدون node_modules)
├─ build-scripts/       ساخت اندروید / iOS / وب
├─ .github/workflows/   بیلد خودکار APK و PWA
├─ ICON-FIX.md          توضیح اصلاح آیکون و روش دیدن آیکون تازه
├─ PUSH-TO-GITHUB.md    انتشار روی مخزن خودت
└─ START-HERE.md        همین فایل
```

## ساخت APK اندروید

```bash
cd source
npm install
npx eas-cli login                  # یا export EXPO_TOKEN=...
npx eas-cli build -p android --profile preview      # APK
npx eas-cli build -p android --profile production   # AAB
```

ساخت محلی (Android SDK + JDK 17):

```bash
npm install && npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease
```

## iOS

```bash
npx eas-cli build -p ios --profile production
```

## بازتولید آیکون‌ها (اگر طرح عوض شد)

```bash
cd source
python3 tools/mkappicons.py      # همهٔ آیکون‌ها را تمام‌لبه می‌سازد
npm run build:web
```

## داده‌ها و پشتیبان

| کار | وب/ویندوز | اندروید | iOS |
|---|---|---|---|
| ذخیره اطلاعات | Save as → Downloads | انتخاب پوشه (SAF) | Save to Files |
| بازیابی | انتخاب فایل | انتخاب‌گر فایل | انتخاب‌گر فایل |
| اشتراک برنامه | Web Share / کپی | منوی اشتراک | منوی اشتراک |
| اشتراک بک‌آپ | فایل JSON | فایل JSON | فایل JSON |

## کنترل کیفیت

```
npx tsc --noEmit → ۰ خطا · npm run build:web → موفق
modiryar-app.vercel.app → ۲۰۰ · سرویس‌ورکر v2 ثبت‌شده · آیکون‌های v2 → ۲۰۰
maskable-512 (محلی و روی دامنه) → inset ۰٪ در هر چهار لبه ✅
```

سازنده: مهدی همتی علمدارلو — © ۱۴۰۵
