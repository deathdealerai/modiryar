# استوری‌های تبلیغی مدیریار (۱۰ استوری ۹:۱۶ — سبک روشن)

ده استوری ۱۰۸۰×۱۹۲۰ برای ده قابلیت واقعی و پرکاربرد مدیریار، به سبک استوری‌های
اپلیکیشن‌های بانکی: پس‌زمینهٔ سفید و خلوت، تیتر کوتاه و درشت با خط باریک رنگی،
زیرتیتر کوتاه با نشان آیکونی، گوشی با اسکرین‌شات واقعی اپ و نشان برند در پایین.
رنگ تأکید هر استوری همان رنگ یکی از ده تم آواتار مدیر است (`THEME_BY_AVATAR`).

| # | فایل | قابلیت | تیتر | رنگ تم |
|---|---|---|---|---|
| ۰۱ | `story-01-voice.png` | حضور و غیاب با صدا | حضور با صدا | `#0E7C86` (آقا ۲ — متفکر) |
| ۰۲ | `story-02-today.png` | کارتابل امروز | کارتابل امروز | `#48797D` (آقا ۳ — شاد) |
| ۰۳ | `story-03-student.png` | پروندهٔ دانش‌آموز | پروندهٔ دانش‌آموز | `#2563EB` (آقا ۱ — رسمی) |
| ۰۴ | `story-04-weekly.png` | گزارش هفتگی + PDF | گزارش هفتگی، آماده | `#C2255C` (بانو ۱ — رسمی) |
| ۰۵ | `story-05-schedule.png` | برنامهٔ هفته و آزمون | برنامهٔ هفته و آزمون | `#92557F` (معلم مجرب بانو) |
| ۰۶ | `story-06-alarm.png` | تقویم شمسی + آلارم | تقویم با آلارم | `#B45309` (بانو ۲ — متفکر) |
| ۰۷ | `story-07-finance.png` | مالی و اسناد | مالی مدرسه، شفاف | `#2F7D4F` (معلم مجرب آقا) |
| ۰۸ | `story-08-checklist.png` | چک‌لیست روزانه | چک‌لیست روز مدیر | `#D97A29` (نومعلم آقا) |
| ۰۹ | `story-09-meetings.png` | جلسات اولیا و پیگیری | جلسات اولیا و پیگیری | `#3E9C96` (نومعلم بانو) |
| ۱۰ | `story-10-offline.png` | آفلاین و حریم خصوصی | آفلاین و امن | `#A21CAF` (بانو ۳ — شاد) |

## بازسازی

```bash
pip install playwright pillow && python3 -m playwright install chromium
npm run build:web                                   # dist/ لازم است
python3 -m http.server 8123 --directory dist &       # سرور محلی برای گرفتن اسکرین‌شات تازه
python3 tools/promo-screens.py                       # store/promo/shots/*.png
python3 tools/make-promo-stories.py                  # store/promo/stories/*.png
```

## ورودی‌ها

- `store/bazaar/screenshots-1.2.0/` — اسکرین‌شات‌های رسمی فروشگاه (۱۲۳۶×۲۷۴۵) برای صفحهٔ گوشی.
- `store/promo/shots/` — تصاویر تکمیلی گرفته‌شده از اپ با Playwright
  (`meetings`, `councils`, `schedule`, `calendar`, `backup`, `weekly`, `visits`).
- `store/promo/crops/` — ده برش کارت شناور
  (`voice` از attendance، `today` از dashboard، `student` از education، `weekly`، `schedule`،
  `alarm`، `finance`، `checklist`، `meetings`، `offline`).
- `store/promo/icon.png` — آیکون برای امضای پایین استوری.
- `web/fonts/Vazirmatn.woff2` و `VazirmatnBold.woff2`.

## نکته‌های تولید

- تیتر ۸۶px (وزن ۸۰۰)، خط زیر آن ۳px با محو شدن دو سر، زیرتیتر ۴۱px راست‌چین با نشان ۹۶px.
- گوشی ۵۱۲px با چرخش ۳ درجه و سایهٔ نرم؛ کارت شناور ۳۹۲px روی گوشهٔ پایین‑چپ.
- خروجی هر فایل با پالت ۲۵۶ رنگ، ۱۶۰–۱۸۵KB (خیلی زیر سقف ۱MB).
- هیچ دادهٔ واقعی در تصاویر نیست؛ نام‌ها و شماره‌ها ساختگی‌اند.
