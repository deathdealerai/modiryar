# انتشار روی گیت‌هاب (مرحله‌به‌مرحله)

مخزن آماده در فایل `modiryar-github-repo.zip` است — دو کامیت آمادهٔ push دارد.
(اتصال GitHub در این گفتگو در دسترس نیست، پس این دو دستور را خودت یک‌بار اجرا کن.)

```bash
unzip modiryar-github-repo.zip        # پوشهٔ modiryar-git ساخته می‌شود
cd modiryar-git
git remote add origin https://github.com/deathdealera/modiryar.git   # اگر repo ساخته نشده، اول در GitHub بسازش
git branch -M main
git push -u origin main
```

## بیلد خودکار بعد از push
فایل `.github/workflows/build.yml` در مخزن هست:
- جاب **web**: نسخهٔ وب (PWA) را بیلد و به‌عنوان artifact آپلود می‌کند — بدون هیچ تنظیم اضافه.
- جاب **android**: اگر در Settings → Secrets → Actions مقدار `EXPO_TOKEN` را بگذاری، APK را با EAS می‌سازد.

## مقداردهی سریع برای APK
```bash
npm i -g eas-cli
eas login                # با حساب Expo
eas init                 # شناسهٔ پروژه در eas.json ثبت می‌شود
eas build -p android --profile preview
```
