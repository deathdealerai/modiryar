# وضعیت مدیریار — نسخهٔ ۱٫۰٫۱۱ (نسخهٔ ۳۴)

آخرین به‌روزرسانی: ۱۸ آذر ۱۴۰۵
نسخه: `1.0.11` · versionCode `11` · service worker `modiryar-v12`

## ۱٫۰٫۱۱ — شش خواستهٔ تازه (نسخهٔ ۳۴)

| # | خواسته | چه شد | وضعیت |
|---|---|---|---|
| ۱ | «پاک‌سازی غایب» → **«همه غایب»** | دکمهٔ حضور و غیاب کنار «همه حاضر» با همان ظاهر؛ `markAll` بدون تغییر منطق | ✅ |
| ۲ | آیکون کنار جملهٔ قصار مدیریتی و «مناسبت امروز» | استیکر **شیپور** (`assets/stickers/megaphone.png`, ۲۵۶×۲۵۶ شفاف) با `IconGlyph` — اندازهٔ آیکون قبلی | ✅ |
| ۳ | آیکون چک‌لیست «بهداشت و فضا» | **ساختمان مدرسه روی کف دست** (`school-on-hand.png`)؛ در کارت چک‌لیست، نوار پیشرفت داشبورد و همهٔ جاهایی که آیکون چک‌لیست می‌آید (`IconGlyph`/`IconCircle`) | ✅ |
| ۴ | «برنامهٔ کلاسی»: منوی کشویی کلاس کنار منوی روز + بازتاب تغییر نام کلاس در کل برنامه | `lib/domain/classes.ts` (`classOptions`, `scheduleItemsFor`, `renameClassReferences`)؛ کلاس‌ها از «دانش‌آموزان» خوانده می‌شوند و تغییر نام کلاس، `ScheduleItem`/`Exam`/`ParentMeeting` را هم‌زمان به‌روز می‌کند | ✅ |
| ۵ | هرجا روز لازم است **تقویم پاپ‌آپ**، هرجا ساعت لازم است **ساعت پاپ‌آپ چرخ‌دار** | `components/Fields.tsx` (`DateField`, `TimeField`) + `components/TimePicker.tsx` (صفحهٔ گرد با عقربه، حلقهٔ ۲۴ ساعته، گام‌های ۵ دقیقه و «ورود دستی»؛ پیش‌فرض = ساعت اکنون). جای‌گذاری در مالی، جلسات، شورا، بازدید، امتحان‌ها، تقویم و پرسنل | ✅ |
| ۶ | اعلام نسخهٔ آپدیت با **ناتیفیکیشن و پاپ‌آپ** | `lib/updates.ts` + `lib/domain/versions.ts` + `components/UpdateNotice.tsx`: خواندن `version.json` (وب: `location.origin`، بومی: سایت رسمی)، بررسی ۳ ثانیه بعد از شروع و هر ۶ ساعت، پاپ‌آپ «به‌روزرسانی در دسترس است» با «دریافت نسخهٔ جدید»/«بعداً» (فراموش‌شده در `modiryar.update.dismissed.v1`) و اعلان سیستمی با کانال `modiryar-info-v1` | ✅ |

### انتشار (۱٫۰٫۱۱)
- سایت: **https://modiryar-app.vercel.app** (نسخهٔ منتشرشده `60828dc`) · `https://modiryar-app.vercel.app/version.json` → ۱٫۰٫۱۱ · سرویس‌ورکر `modiryar-v12`
- مخزن: `deathdealerai/modiryar` شاخهٔ `main` تا `60828dc`
- بیلد APK اندروید در EAS: `https://expo.dev/accounts/mahdihematis-team/projects/modiryar/builds/c5affb88-f165-4630-a828-2414fb11b3a7`

### تأییدها (۱٫۰٫۱۱)
- `npx tsc -p tsconfig.check.json` → **پاک** · `npx tsx test/run.ts` → **۴۲/۴۲** (تست تازه: کلاس‌ها، ساعت، نسخه‌ها + همگامی نسخه در `app.json`/`package.json`/`web/version.json`)
- `python3 test_1010.py` → **۱۸/۱۸** · `python3 test_109.py` → **۲۳/۲۳** · بدون خطای کنسول
- مقایسهٔ پیکسلی با پایهٔ `v1.0.10-baseline`: ۱۲ صفحه یکسان؛ تنها تفاوت معنادار `08-schedule.png` (۸٫۵٪ — منوی کشویی کلاس، عمدی) و نویز <۱٪ داشبورد برای استیکرها
- **آزمون زندهٔ پاپ‌آپ آپدیت:** با `version.json` ساختگی ۱٫۰٫۱۲ پاپ‌آپ ظاهر شد؛ پس از «بعداً» دیگر تکرار نشد
- **مرجع نسخه:** عدد نسخه در کد (`lib/updates.ts`) ثابت است و تست همگامی آن با `app.json` را بررسی می‌کند (مقدار `expoConfig.version` در باندل وب کهنه می‌ماند)

## سه خواستهٔ نسخهٔ ۱٫۰٫۹
| # | خواسته | چه شد | وضعیت |
|---|---|---|---|
| ۱ | استخراج PDF در **همهٔ پلتفرم‌ها** (اندروید/iOS/وب) | موتور مشترک `lib/pdfLayout.ts` + `pdfjs-dist@3.11.174`؛ در وب `lib/pdfx.web.ts` و در بومی `lib/pdfx.ts` (تنبل/تنبل‌بار). `String.normalize` برای Hermes با `safeNormalize` ایمن شد و برای محیط بدون `TextDecoder`/`structuredClone` پلی‌فیل گذاشته شد. | ✅ |
| ۲ | جای هر مقدار **هوشمند** تشخیص داده شود (مثلاً «نام خانوادگی» قبل از «نام») | `parseStudentGrid`: تطبیق فازی سرستون + تشخیص از روی محتوای ستون وقتی سرستون نیست؛ نام همیشه «نام + نام خانوادگی» ساخته می‌شود، مستقل از ترتیب فایل. **جدید:** کاربر می‌تواند با زدن روی هر چیپ، نقش آن ستون را اصلاح کند (`roleOverrides`). | ✅ |
| ۳ | تقویت خواندن متن فارسی (با فایل واقعی کاربر آزمون شد) | امتیازدهی در سطح **هر خانه** (نه کل صفحه)، اصلاح متن بصری/برعکس، گروه‌بندی ارقام لاتین (`+98 912 …`)، ارقام فارسی/عربی، اعراب و کشیده، حذف سطرهای سرستون تکراری و «جمع کل». | ✅ |





## بازنویسی کد (Refactor) — ۲۰ آذر ۱۴۰۵ · بدون تغییر نسخه و بدون تغییر رفتار

هدف: خوانایی، نگهداری‌پذیری، توسعه‌پذیری، عملکرد و امنیت — با قانون «هیچ تغییر ظاهری/عملکردی».
مستند کامل: `REFACTOR-1.0.10.md`.

- **ساختار داده:** `lib/store.tsx` (۷۲۱ خط) → `lib/model/{types,seed,migrate,ids}` + `lib/store/{provider,persistence}` و `lib/store.tsx` فقط Barrel (۳۰ خط).
- **کتابخانهٔ UI:** `components/ui.tsx` (۴۵۱ خط) → `components/kit/{hooks,typography,layout,controls,overlays}` و `components/ui.tsx` فقط Barrel (۲۲ خط). هیچ importی در صفحه‌ها تغییر نکرد.
- **منطق تجاری از UI جدا شد:** `lib/domain/{finance,attendance,planner,exams,dateKey}` — توابع خالص، تغییرناپذیر و تست‌شده.
- **امنیت:** `lib/security/urlPolicy.ts` (مسدودسازی `javascript:`/`data:`/`file:` در پنج نقطهٔ بازکردن پیوند) و `lib/security/backup.ts` (سقف ۶MB، اعتبارسنجی ساختار، حذف `__proto__`/`constructor`/`prototype`).
- **کارایی:** جمع دسته‌بندی مالی از O(دسته×سند) به O(سند)؛ جداسازی کانال «تم» از «داده» تا تغییر داده باعث رندر مجدد اجزای ظاهری نشود؛ `useMemo` برای مقدار Context و تم.
- **کد مرده:** حذف `ui.tsx` ریشه، ۱۷ اسکریپت یک‌بارمصرف `test/`، `components/BirthdayModal.tsx` و یک `export` خالی.
- **تست:** `npm test` از ۹/۹ به **۳۲/۳۲** · `tsc` پاک · `test_1010.py` **۱۸/۱۸** · `test_109.py` **۲۳/۲۳**.
- **اثبات عدم تغییر ظاهر:** مقایسهٔ پیکسلی ۱۳ صفحه با نسخهٔ پیش از بازنویسی → **۱۳/۱۳ یکسان** (ابزار: `tools/visual_capture.py`, `tools/visual_diff.py`).

## ۱٫۰٫۱۰ — رفع باگ‌های جزئی (نسخهٔ ۳۳)

- **آلارم واقعی سیستمی:** `lib/alarms.ts` + `expo-notifications`؛ زنگ آلارم سفارشی (`assets/sounds/alarm.wav`)، ویبره، اعلان متنی و کانال `ALARM` با `bypassDnd` — حتی با بسته بودن برنامه. سه ابزار در تنظیمات: وضعیت مجوز، همگام‌سازی، آلارم آزمایشی.
- **ذخیره‌سازی بخش‌بخشی (۲۵ کلید `modiryar.v3.*`)** با debounce، نمایش خطای ذخیره، flush هنگام background، نمایش حجم داده و مهاجرت خودکار از blob قدیمی.
- **صوت از داده جدا شد** (فایل واقعی روی دستگاه / کلید مستقل روی وب) + حذف فایل با حذف یادداشت.
- **تأیید بازیابی + بک‌آپ خودکارِ پیش از بازیابی + Undo**.
- **فیلد `year`** برای امتحان/جلسه/مراجعه/مالی/بازدید + فیلتر و مهر خودکار.
- **FlatList در حضور و غیاب**، رندر تدریجی مالی، `xlsx` تنبل (باندل اولیه ۴٫۳MB).
- **ErrorBoundary + BackHandler اندروید + uid امن‌تر + migrate بدون قاطی‌شدن دادهٔ نمونه**.
- **دسترس‌پذیری:** `accessibilityRole/Label` روی کامپوننت‌های مشترک، حداقل فونت ۱۱٫۵px، **CSP** و هدرهای امنیتی روی Vercel، سرویس‌ورکر `modiryar-v11`.
- **تست:** `npm test` → ۹/۹ · `test_1010.py` → ۱۸/۱۸ · `test_109.py` → ۲۳/۲۳.
- فهرست کامل: `FIXES-1.0.10.md`. **انجام‌نشده به‌درخواست کاربر:** قفل پروندهٔ دانش‌آموزان و تغییر داده‌های نمونه.
- **انتشار:** GitHub `d755e4f` + `d1d255d` + `060aa2f` روی `main` · Vercel https://modiryar-app.vercel.app (production, CSP فعال, sw v11)
- **بیلد اندروید:** EAS `96edfccb-e624-40eb-8f57-53a8f877276f` (FINISHED · ۱٫۰٫۱۰ · versionCode ۱۰) · APK 45MB: https://drive.google.com/file/d/19XC3WleK2y7YrJZiZPDD53vRjvu9wC-K/view
- **کد منبع:** https://drive.google.com/file/d/1N2ULog_uv27iTSDi8fKFJBtnA_F7dM3K/view · **مستند رفع باگ:** https://docs.google.com/document/d/1slMizfMi7drd4hRTcpaxf9OfGE2ci3SD/edit

## انتشار نسخهٔ ۱٫۰٫۹ (GitHub + Vercel)

| مورد | نشانی |
|---|---|
| مخزن GitHub | https://github.com/deathdealerai/modiryar |
| کامیت این نسخه | `e78e8a8` — «مدیریار ۱٫۰٫۹ — …» روی شاخهٔ `main` |
| سایت زندهٔ Vercel | https://modiryar-app.vercel.app |
| دامنه‌های مستعار | modiryar-edu.vercel.app · modiryar-psi.vercel.app · modiryar-mahdi-hemati.vercel.app |
| شناسهٔ استقرار | `dpl_7jYYYCcyzrSaA56GSRyBmZwepRpN` (READY · production) |
| اینسپکتور | https://vercel.com/mahdi-hemati/modiryar/7jYYYCcyzrSaA56GSRyBmZwepRpN |

**بررسی پس از انتشار:** `GET /` → ۲۰۰ با همان باندل محلی (`index-b40e49a6…js`)،
`sw.js` → `modiryar-v10`، `manifest.webmanifest` → ۲۰۰، و md5 آیکون ۵۱۲ روی سرور با نسخهٔ محلی یکسان.
اسموک‌تست کامل روی دامنهٔ زنده: **۲۳/۲۳ سنجه سبز**، بدون خطای کنسول.

**روش انتشار:** `git push` به `main` + `cd site && vercel deploy --prod --yes --name modiryar --token=…`
(توکن‌ها فقط در `.deploy.env` می‌مانند و در مخزن/زیپ نیستند).

## ۱٫۰٫۹ — هفت خواستهٔ تازه (نسخهٔ ۳۲)

| # | خواسته | چه شد | فایل |
|---|---|---|---|
| ۱ | برنامه امتحانی: افزودن/ویرایش امتحان + اشتراک‌گذاری هر امتحان | شیت کامل با نام درس، انتخاب کلاس (Dropdown از کلاس‌ها)، تاریخ شمسی با تاریخ‌یاب، ساعت، وضعیت «برگزار شد/نشده»، نوع آزمون، ذخیرهٔ تغییرات و حذف. آیکون شیر کردن روی هر کارت + دکمهٔ «اشتراک‌گذاری این امتحان» در فرم (متن فارسی آمادهٔ واتساپ/تلگرام/ایتا/بله/شاد). ضمناً FAB که پشت نوار پایین گم می‌شد بالا آمد (`bottom: embedded ? 96 : 104`). | `screens/Exams.tsx` |
| ۲ | لوگو دقیقاً وسط کادر بالای منو | لوگو در یک ظرف تمام‌عرض با `alignItems:center` نشست؛ آزمون خودکار: اختلاف مرکز = ۰px | `components/Drawer.tsx` |
| ۳ | حذف متن کنار دکمهٔ اشتراک برنامهٔ کلاسی + ذخیره/اشتراک PDF و PNG | دکمه‌ها فقط آیکون شدند (هدر و حالت جاسازی‌شده). شیت تازه: انتخاب بازه (کل هفته / همان روز) + «ذخیرهٔ PDF»، «ذخیرهٔ تصویر PNG»، «ارسال PDF»، «ارسال تصویر PNG»، «ارسال متن». بومی: SAF برای انتخاب پوشه در اندروید، برنامهٔ فایل‌ها در iOS؛ وب: دانلود مستقیم PNG و چاپ→Save as PDF | `screens/Schedule.tsx` · `lib/scheduleExport.ts` · `lib/scheduleExport.web.ts` |
| ۴ | متن برند: «مدیریار؛ دستیار هوشمند مدیریت مدرسه» | در Hero، امضای پایین صورتجلسه/بازدید و صفحهٔ تنظیمات | `components/Hero.tsx` · `screens/CouncilDetail.tsx` · `lib/visits.ts` · `screens/Settings.tsx` |
| ۵ | حذف برچسب‌های آواتار + شش تم رنگی مجزا | برچسب «آواتار آقایان/بانوان» و «آقا ۱…/بانو ۲…» حذف شد؛ زیر هر آواتار فقط سه نقطهٔ رنگ تمِ همان آواتار است. شش تما مجزا: آقا۱ آبی، آقا۲ فیروزه‌ای، آقا۳ بنفش (ظاهر فعلی)، بانو۱ سرخابی، بانو۲ کهربایی، بانو۳ ارغوانی (ظاهر فعلی) — هر کدام نسخهٔ روشن و تیره | `lib/theme.ts` (`THEME_BY_AVATAR` + `themeForAvatar`) · `lib/store.tsx` · `screens/Settings.tsx` |
| ۶ | «تمامی حقوق محفوظ است ©» زیر نام سازنده در منو | سطر تازه زیر «سازنده: مهدی همتی علمدارلو» | `components/Drawer.tsx` |
| ۷ | پوستر آیکون برنامه در پلتفرم‌ها | پوستر ساخته‌شده با رندر واقعی CSS/مرورگر (نه تولید تصویری): آیکون تطبیقی اندروید در سه ماسک (دایره/اسکویرکل/مربع گرد)، آیکون iOS، تب مرورگر و نصب PWA با اندازه‌های ۱۹۲/۵۱۲/ماسک‌بل، میانبر دسکتاپ و نوار وظیفه + جدول مشخصات | `Modiryar-icon-platforms-poster.png` / `.pdf` (در ریشهٔ ورک‌اسپیس) |

**تست:** `test_109.py` روی بیلد وب → **۲۳/۲۳ سنجه سبز**، بدون خطای کنسول.
شش گرادیان یکتا برای شش آواتار ثبت شد (آبی/فیروزه‌ای/بنفش/سرخابی/کهربایی/ارغوانی).

## ۱٫۰٫۸ — ده بند درخواست کاربر (نسخهٔ ۳۱)

| # | خواسته | چه شد | فایل |
|---|---|---|---|
| ۱ | «برنامه کلاسی» در امور آموزشی، بین «پرسنل» و «برنامه امتحانی» | سگمنت پنجم اضافه شد: `attendance → students → teachers → schedule → exams` و `<Schedule embedded />` | `screens/Education.tsx` |
| ۲ | دسترسی سریع از «سایر امکانات» | «برنامه کلاسی» به `MORE_ITEMS` منوی همبرگری و شبکهٔ «بیشتر» افزوده شد (route تازهٔ `Schedule` در پشته) | `components/Drawer.tsx` · `screens/More.tsx` · `App.tsx` |
| ۳ | خروجی PDF و PNG + اشتراک‌گذاری در پیام‌رسان‌ها | شیت «خروجی و اشتراک‌گذاری»: PDF کل هفته، PDF روز، تصویر PNG، متن فارسی. بومی: `expo-print` + `react-native-view-shot` + `expo-sharing`؛ وب: پنجرهٔ چاپ A4 افقی + ساخت PNG روی canvas + Web Share API (فایل) یا دانلود | `lib/schedulePoster.ts` · `lib/scheduleExport.ts` · `lib/scheduleExport.web.ts` · `components/SchedulePoster.tsx` · `screens/Schedule.tsx` |
| ۴ | «پرسنل» → «پرسنل مدرسه» | برچسب سگمنت، زیرعنوان هدر، برچسب شبکهٔ «بیشتر» و متن‌ها | `screens/Education.tsx` · `screens/More.tsx` |
| ۵ | حذف «تولدهای پیشِ رو» از داشبورد | کل بخش و محاسبهٔ `upcomingBirthdays` حذف شد (پاپ‌آپ تولد از قبل حذف شده بود) | `screens/Dashboard.tsx` |
| ۶ | تب «برنامه» همان‌جا ولی با نام «برنامه ریزی» + پلنر حرفه‌ای | `TABS[2].label = برنامه ریزی` و `case 2 → <Planner />`: ثبت کار، اولویت (بالا/متوسط/پایین)، بازهٔ زمانی و تاریخ اجرا (تاریخ‌یاب شمسی)، مسئول اجرا از **پرسنل مدرسه**، وضعیت، ارزیابی ۱–۵ ستاره + توضیح، فیلتر امروز/هفته/انجام‌شده، شمارندهٔ عقب‌افتاده و «گزارش» متنی در پیام‌رسان‌ها | `screens/Planner.tsx` (جدید) · `App.tsx` · `lib/store.tsx` |
| ۷ | چک‌لیست «نیروی انسانی»: ثبت غیبت‌ها + اطلاع‌رسانی به اولیا | دو آیتم به seed و **مهاجرت داده** اضافه شد | `lib/store.tsx` |
| ۸ | چک‌لیست «بهداشت و فضا»: تاریخ کپسول آتش‌نشانی، ایمن‌سازی فضاهای پرخطر، کامل بودن جعبهٔ کمک‌های اولیه | سه آیتم به seed و **مهاجرت داده** اضافه شد | `lib/store.tsx` |
| ۹ | حذف «آقا/بانو»؛ تغییر ظاهر با زدن روی آواتار؛ آواتار سوم = ظاهر فعلی | بلوک جنسیت حذف شد؛ شش آواتار در دو ردیف (آقایان/بانوان) با برچسب «آقا ۱..۳» و «بانو ۱..۳»؛ کلیک روی هر آواتار جنس+آواتار را ست می‌کند و تم فوراً عوض می‌شود. ترتیب `AVATARS` طوری چیده شد که `male-happy`/`female-happy` (ظاهر فعلی) **سوم** باشند و پیش‌فرض هم همان‌ها باشند | `screens/Settings.tsx` · `lib/avatars.ts` · `lib/store.tsx` (مهاجرت) |
| ۱۰ | لوگوی پیوست: آیکون نصب، splash و هدر منو بدون بک‌گراند | از `uploads/seedream-5.0-pro.png`: `icon.png`، `adaptive-icon`، `android-icon-foreground/monochrome/background`، `splash.png`، `favicon`، آیکون‌های PWA (۱۹۲/۵۱۲/maskable/apple-touch) و `logo-transparent.png` (بک‌گراند حذف شد) برای هدر منو و صفحهٔ لودینگ، به‌جای متن لاله‌زار | `assets/*` · `app.json` · `components/Drawer.tsx` · `components/Splash.tsx` |

**مهاجرت داده (`migrate` در `lib/store.tsx`):** داده‌های قبلی کاربر با `{...seed(), ...loaded}` بالا می‌آید و سپس
(الف) آیتم‌های تازهٔ چک‌لیست فقط **افزوده** می‌شوند (وضعیت آیتم‌های موجود دست‌نخورده)،
(ب) آرایهٔ `plans` اگر نبود ساخته می‌شود،
(ج) آواتار نامعتبر/خالی به آواتار سوم همان جنس بازمی‌گردد. نسخهٔ ارتقایافته فوراً ذخیره می‌شود.

**تست:** `test_108.py` روی بیلد وب (پورت ۴۱۸۰) → ۲۵/۲۵ سنجه سبز، بدون خطای کنسول؛
PDF (پنجرهٔ چاپ با محتوای درست)، PNG (۱۸۰KB، ارقام فارسی)، متن (کپی در کلیپ‌بورد) و هر ده بند بررسی شد.

## ۱٫۰٫۷ — رفع ریشه‌ای «متن خراب» در PDFهای فارسی

خیلی از PDFهای نرم‌افزارهای مدرسه، فونت را subset می‌کنند و `ToUnicode` را با کدهای
بی‌معنی (FE00…) پر می‌کنند؛ نتیجه این بود که pdf.js متن را «︿﹬دریز» می‌خواند و هیچ
تشخیص ستونی درست کار نمی‌کرد. این فایل‌ها معمولاً **Tagged PDF** هستند و متن واقعی هر گلیف
در `/ActualText` نوشته شده — همان چیزی که Acrobat می‌خواند و pdf.js 3.x دور می‌ریزد.

`lib/pdfActualText.ts` (جدید، کاملاً بومی و بدون DOM):
- اسکن آبجکت‌های PDF + باز کردن استریم‌ها با `pako` (کار در وب/اندروید/iOS)
- تفسیر عملگرهای متنی (`Tj/TJ/Td/Tm/Tf/BDC…`) و برداشتن متن از `/ActualText`
- خواندن `ToUnicode` هر فونت به‌عنوان مکمل + جدول عرض گلیف‌ها (`/W`، `/Widths`)
- ساخت اجراهای متنی با موقعیت مکانی و دادن به همان `buildRows`

بهبودهای تشخیص فارسی:
- گلیف‌های چندحرفی (لام‌الف) هنگام معکوس‌سازی یک واحد در نظر گرفته می‌شوند (`ملاحظات` → `ملاحظات`).
- فاصلهٔ ساختگی بعد از حروف نچسبان (ا د ذ ر ز ژ و) حذف می‌شود.
- `detectFamilyFirst`: اگر سرستون «نام خانوادگی و نام» بود، خودکار ترتیب برعکس می‌شود
  و `splitFamilyFirst` نام/شهرت را با کمک واژگان جدا می‌کند.
- سرستون‌های «کد دانش‌آموزی/نوبت/ملاحظات» هرگز به‌عنوان تلفن یا کد ملی حدس زده نمی‌شوند.
- ردیف‌های پانویس/امضا و واژه‌های وضعیت («خوب»، «ندارد») دیگر دانش‌آموز حساب نمی‌شوند.

نتیجه روی فایل واقعی کاربر (`test/fixtures/real-7a.pdf`): «۲۲ دانش‌آموز» با نام و نام پدر درست،
به‌جای ۳۳ ردیف بی‌معنی.

## آزمون‌ها (همه سبز)
- `npx tsx test/parse.test.ts` → **۱۴ سنجه**: ۴ PDF ساختگی + PDF واقعی کاربر + xlsx + CSV خانوادگی‌اول
- `npx tsx test/nativePath.test.ts` → مسیر بومی بدون `TextDecoder`/`structuredClone`/`DOMMatrix`
- `NODE_OPTIONS=--max-old-space-size=1400 npx tsc -p tsconfig.check.json` → بدون خطا
- `python3 /home/user/test_v29a.py` (Playwright، پورت ۴۲۱۰) → **همه ✅، ۰ خطای کنسول**؛ شامل اصلاح دستی نقش ستون
- `npx expo export -p android --output-dir /tmp/andexp` → موفق (پکیج بومی سالم)
- EAS build ابری → APK نصب‌شدنی

## فایل‌های تغییر‌یافته
`lib/textUtil.ts` (جدید) · `lib/pdfLayout.ts` · `lib/smartParse.ts` · `lib/persianLexicon.ts` · `lib/pdfx.ts` · `lib/pdfx.web.ts` · `lib/pdfShims.ts` · `lib/csv.ts` · `screens/People.tsx` · `app.json` · `web/sw.js` · `screens/Settings.tsx`

## تاریخچه
- نسخهٔ ۳۴ (۱٫۰٫۱۱): شش خواسته — «همه غایب»، استیکر شیپور، آیکون ساختمان مدرسه روی کف دست، منوی کشویی کلاس در برنامهٔ کلاسی، تقویم/ساعت پاپ‌آپ، اعلام نسخهٔ آپدیت با ناتیفیکیشن و پاپ‌آپ.
- نسخهٔ ۳۳ (۱٫۰٫۱۰): رفع باگ‌های جزئی (آلارم سیستمی، ذخیره‌سازی بخشی، تأیید بازیابی، سال تحصیلی، دسترس‌پذیری) + بازنویسی ساختار کد بدون تغییر ظاهر.
- نسخهٔ ۳۲ (۱٫۰٫۹): برنامه امتحانی با ویرایش/اشتراک، لوگوی وسط منو، آیکون اشتراک برنامهٔ کلاسی با ذخیره/اشتراک PDF و PNG، متن برند تازه، شش تم آواتار و پوستر آیکون پلتفرم‌ها.
- نسخهٔ ۳۱ (۱٫۰٫۸): ده بند درخواست — برنامه کلاسی در امور آموزشی + خروجی PDF/PNG، «پرسنل مدرسه»، حذف تولدهای پیشِ رو، پلنر «برنامه ریزی»، آیتم‌های تازهٔ چک‌لیست‌ها، ظاهر آواتارمحور و لوگوی تازه.
- نسخهٔ ۲۸ (۱٫۰٫۵): حذف پاپ‌آپ تولد، «وارد کردن اطلاعات» با تأیید، ادغام مراجعات در «جلسات با اولیا»، یادداشت صوتی، چینش منو با کشیدن، «برنامه امتحانی»، یادداشت تاریخ‌دار.
- نسخهٔ ۲۷ (۱٫۰٫۴): حذف «به تفکیک پایه»، ورود از اکسل/سیدا، نام پدر و کد ملی، وضعیت‌های خاص دانش‌آموز.

## لینک‌های تحویل (۱٫۰٫۹)
- APK: https://drive.google.com/file/d/1QPnwRrqTlVVIPgOafhwk0JHli2Qbodfs/view
- کد پروژه (zip): https://drive.google.com/file/d/19Tr2wWbT3myd1vMG5mWW9leasXKETXIS/view
- بیلد EAS: https://expo.dev/accounts/mahdihematis-team/projects/modiryar/builds/c08ec2c2-3349-4e61-8a75-c62186d4d082
- پوستر آیکون پلتفرم‌ها (PNG): https://drive.google.com/file/d/1HkELFzPNSbQOQqmPb001qnGmIj53-pbU/view
- پوستر آیکون پلتفرم‌ها (PDF): https://drive.google.com/file/d/15rwPntKGVEUZgn4VSIIqE0mhRaQm5D8z/view
- پیش‌نمایش وب (محلی): http://127.0.0.1:4180

### تحویل پیشین (۱٫۰٫۸)
- APK: https://drive.google.com/file/d/1mbasBpNPT0J1Eacx6OQ_zrD9L20vRStA/view
- کد پروژه (zip): https://drive.google.com/file/d/1f_HNaXWa70p263efkUoiaCBbYHuvlmZH/view
- بیلد EAS: https://expo.dev/accounts/mahdihematis-team/projects/modiryar/builds/2f8b327a-3a18-4be4-a787-e5db775b5ebf

### تحویل پیشین (۱٫۰٫۷)
- APK: https://drive.google.com/file/d/1UKFhULd40c0zH1Uk4wzJdtYUnKJ6JQWa/view
- کد پروژه (zip): https://drive.google.com/file/d/1BccmM9nsb28wgAG6E3rBh1OKAiGDq8HP/view
- بیلد EAS: https://expo.dev/accounts/mahdihematis-team/projects/modiryar/builds/7db69aa1-331e-44c6-a47a-f9aeade3021d
