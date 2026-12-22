# پوستهٔ ویندوز (Electron)

نسخهٔ دسکتاپ همان بیلد وب را داخل یک پنجرهٔ Electron اجرا می‌کند؛ بنابراین **همیشه با آخرین
تغییرات اپ هماهنگ است** — کافی است `dist/` تازه در `desktop/app/` کپی شود.

```bash
npm run build:web            # خروجی dist/ (نسخهٔ ۱٫۳٫۰)
rm -rf desktop/app && cp -r dist desktop/app
cd desktop && npm install && npm run dist:win     # روی ویندوز: نصب‌کننده + نسخهٔ پرتابل
```

در گیت‌هاب: گردش‌کار «نسخهٔ ویندوز (نصب‌کننده)» را دستی اجرا کن؛ `Modiryar-Setup-1.3.0.exe`
و `Modiryar-Portable-1.3.0.exe` به‌عنوان Artifact آماده می‌شوند.

نکته: `desktop/app/` در مخزن نگهداری نمی‌شود (خروجی بیلد است).
