/**
 * فهرست جست‌وجو — «بخش‌ها» و «داده‌ها».
 *
 * ایراد کاربر (درست): جست‌وجوی «امتحان» چیزی پیدا نمی‌کرد، چون فقط نام
 * دانش‌آموز/عنوان جلسه جست‌وجو می‌شد و خودِ «بخش‌ها» ایندکس نداشتند.
 * اکنون هر ۲۱ صفحه با مترادف‌هایش ایندکس شده است (امتحان = آزمون = ارزشیابی)
 * و نتیجه‌ها رتبه‌بندی می‌شوند؛ داده‌ها هم با فیلدهای بیشتر و اعداد فارسی.
 */

export type SearchTarget = { screen?: string; tab?: number; params?: any };

export type PageEntry = {
  key: string;
  title: string;
  sub: string;
  icon: string;
  keywords: string[];
  target: SearchTarget;
};

/** یکسان‌سازی متن فارسی/عربی + اعداد، برای تطبیق بی‌دردسر */
export function normalizeFa(input: string): string {
  return String(input || '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[‌\u200e\u200f\u064B-\u0652\u0670]/g, ' ')
    .replace(/[()،,:؛.\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export const PAGES: PageEntry[] = [
  {
    key: 'dashboard', title: 'داشبورد', sub: 'نمای کلی مدرسه، حضور امروز و کارهای امروز', icon: 'grid-outline',
    target: { tab: 0 },
    keywords: ['داشبورد', 'خانه', 'صفحه اصلی', 'نمای کلی', 'خلاصه', 'امروز', 'کارهای امروز', 'آمار مدرسه'],
  },
  {
    key: 'attendance', title: 'حضور و غیاب', sub: 'ثبت حضور روزانه، غایب و تأخیر، گزارش حضور', icon: 'checkmark-done-outline',
    target: { tab: 1 },
    keywords: ['حضور', 'غیاب', 'حاضر', 'غایب', 'تأخیر', 'تاخیر', 'ثبت حضور', 'لیست حضور', 'کارت حضور', 'غیبت', 'حضور و غیاب', 'سیدا'],
  },
  {
    key: 'exams', title: 'امتحانات', sub: 'ثبت و مدیریت آزمون‌ها و برنامهٔ امتحانات', icon: 'document-text-outline',
    target: { screen: 'Exams' },
    keywords: ['امتحان', 'امتحانات', 'آزمون', 'آزمون‌ها', 'ارزشیابی', 'نمره', 'میان‌ترم', 'میان ترم', 'پایان ترم', 'برنامه امتحانات', 'تست', 'quiz', 'exam'],
  },
  {
    key: 'schedule', title: 'برنامهٔ کلاسی', sub: 'جدول هفتگی کلاس‌ها، درس و دبیر، تعداد زنگ', icon: 'calendar-number-outline',
    target: { screen: 'Schedule' },
    keywords: ['برنامه کلاسی', 'برنامه هفتگی', 'جدول', 'زنگ', 'زنگ‌ها', 'درس', 'دبیر', 'تدریس', 'ساعت کلاس', 'کلاس‌بندی', 'تقسیم ساعت'],
  },
  {
    key: 'people', title: 'دانش‌آموزان و پرسنل', sub: 'کلاس‌ها، دانش‌آموزان، معلمان و پروندهٔ هر نفر', icon: 'people-outline',
    target: { screen: 'People' },
    keywords: ['دانش‌آموز', 'دانش آموز', 'دانش‌آموزان', 'کلاس', 'کلاس‌ها', 'پرسنل', 'معلم', 'دبیران', 'کارکنان', 'نیروی انسانی', 'پرونده', 'شماره تلفن', 'نمایندگان', 'ثبت‌نام', 'ثبت نام', 'لیست'],
  },
  {
    key: 'finance', title: 'امور مالی', sub: 'درآمد، هزینه، اسناد مالی و دسته‌بندی', icon: 'wallet-outline',
    target: { tab: 3 },
    keywords: ['مالی', 'امور مالی', 'حسابداری', 'درآمد', 'هزینه', 'سند', 'فیش', 'شهریه', 'حقوق', 'خرید', 'بودجه', 'صندوق', 'دریافتی', 'پرداختی', 'تراز', 'گزارش مالی'],
  },
  {
    key: 'planner', title: 'برنامه‌ریزی', sub: 'کارها، اولویت‌ها، مسئول اجرا و ارزیابی', icon: 'albums-outline',
    target: { tab: 2 },
    keywords: ['برنامه ریزی', 'برنامه‌ریزی', 'کار', 'کارها', 'وظیفه', 'تکلیف', 'پلنر', 'planner', 'اولویت', 'سررسید', 'مسئول', 'ارزیابی کار'],
  },
  {
    key: 'calendar', title: 'تقویم', sub: 'رویدادها، مناسبت‌ها و آلارم‌ها', icon: 'calendar-outline',
    target: { tab: 4 },
    keywords: ['تقویم', 'رویداد', 'مناسبت', 'آلارم', 'یادآور', 'زنگ', 'رنگ تقویم', 'تقویم شمسی', 'تاریخ'],
  },
  {
    key: 'checklists', title: 'چک‌لیست‌ها', sub: 'بهداشت و فضا، ایمنی، بازرسی و تجهیزات', icon: 'checkbox-outline',
    target: { screen: 'Checklist', params: { id: 'cl1' } },
    keywords: ['چک‌لیست', 'چک لیست', 'چکلیست', 'بازرسی', 'ایمنی', 'بهداشت', 'فضا', 'تجهیزات', 'کپسول', 'آتش‌نشانی', 'آتش نشانی', 'مدارک', 'ارزیابی'],
  },
  {
    key: 'meetings', title: 'جلسات با اولیا', sub: 'ملاقات‌ها، موضوع جلسه و یادداشت صوتی', icon: 'chatbubbles-outline',
    target: { screen: 'Meetings' },
    keywords: ['جلسه', 'جلسات', 'اولیا', 'ملاقات', 'دیدار', 'مشاوره', 'والدین', 'ارتباط با اولیا', 'یادداشت جلسه', 'صوت'],
  },
  {
    key: 'followup', title: 'پیگیری غیبت', sub: 'غایبان، پیام آماده به ولی و ثبت پیگیری', icon: 'alert-circle-outline',
    target: { screen: 'FollowUp' },
    keywords: ['پیگیری', 'غیبت', 'غایب', 'غایبین', 'اولیا', 'پیامک غیبت', 'اطلاع به ولی', 'تماس با والدین', 'مستندسازی'],
  },
  {
    key: 'councils', title: 'شوراها و صورت‌جلسه', sub: 'شورای دبیران، انجمن و مصوبه‌ها', icon: 'megaphone-outline',
    target: { screen: 'Councils' },
    keywords: ['شورا', 'شوراها', 'صورت‌جلسه', 'صورتجلسه', 'مصوبه', 'دبیران', 'انجمن', 'شورای مدرسه', 'جلسه رسمی'],
  },
  {
    key: 'visits', title: 'بازدیدها', sub: 'بازدید از کلاس‌ها و نظارت آموزشی', icon: 'eye-outline',
    target: { screen: 'Visits' },
    keywords: ['بازدید', 'بازدیدها', 'نظارت', 'مشاهده تدریس', 'بازدید کلاس', 'کلاس درس', 'ارزشیابی معلم'],
  },
  {
    key: 'sida', title: 'خروجی اکسل (سیدا)', sub: 'گزارش حضور قابل خروجی برای سیدا/سناد', icon: 'grid-outline',
    target: { screen: 'Sida' },
    keywords: ['سیدا', 'سناد', 'اکسل', 'excel', 'csv', 'خروجی', 'گزارش اکسل', 'جدول حضور'],
  },
  {
    key: 'sms', title: 'پیام به اولیا', sub: 'متن آماده، ارسال با پیام‌رسان و اطلاع‌رسانی', icon: 'chatbox-ellipses-outline',
    target: { screen: 'Sms' },
    keywords: ['پیام', 'پیامک', 'sms', 'اطلاع‌رسانی', 'اولیا', 'واتساپ', 'تلگرام', 'متن آماده', 'قالب پیام', 'ارسال'],
  },
  {
    key: 'links', title: 'لینک‌ها و سامانه‌ها', sub: 'نشانی سامانه‌ها و سایت‌های مفید', icon: 'link-outline',
    target: { screen: 'Links' },
    keywords: ['لینک', 'لینک‌ها', 'سایت', 'سامانه', 'نشانی', 'ltms', 'سناد', 'اینترنت', 'بوکمارک'],
  },
  {
    key: 'documents', title: 'اسناد و پرونده‌ها', sub: 'بخشنامه‌ها، تصویر مدارک و فایل‌ها', icon: 'folder-open-outline',
    target: { screen: 'Documents' },
    keywords: ['سند', 'اسناد', 'مدرک', 'مدارک', 'پرونده', 'فایل', 'بخشنامه', 'تصویر', 'پیوست', 'اسکن', 'pdf'],
  },
  {
    key: 'about', title: 'درباره ما', sub: 'پدیدآورنده، راه‌های ارتباطی و نسخهٔ برنامه', icon: 'information-circle-outline',
    target: { screen: 'About' },
    keywords: ['درباره', 'درباره ما', 'پدیدآورنده', 'سازنده', 'طراح', 'تماس', 'ارتباط', 'ایمیل', 'سیویلیکا', 'مقاله', 'کانال', 'معلمانه‌ها', 'نسخه'],
  },
  {
    key: 'weekly', title: 'گزارش هفتگی', sub: 'خلاصهٔ هفته: حضور، مالی، جلسات و پیشِ رو — متن، PDF و تصویر', icon: 'stats-chart-outline',
    target: { screen: 'WeeklyReport' },
    keywords: ['گزارش هفتگی', 'گزارش', 'هفتگی', 'خلاصه هفته', 'دوره', 'آمار هفته', 'ارسال به اداره', 'pdf', 'weekly'],
  },
  {
    key: 'settings', title: 'تنظیمات', sub: 'پشتیبان و بازیابی، تم، اندازهٔ متن، حساب کاربری', icon: 'settings-outline',
    target: { screen: 'Settings' },
    keywords: ['تنظیمات', 'setting', 'پشتیبان', 'بک‌آپ', 'بکاپ', 'بازیابی', 'ریستور', 'تم', 'رنگ', 'اندازه متن', 'فونت', 'آواتار', 'نسخه', 'حریم خصوصی', 'سال تحصیلی', 'راهنما', 'گزینه‌های پیشرفته', 'یادآور', 'یادآور روزانه', 'یادآوری', 'اعلان', 'نوتیفیکیشن', 'زنجیره'],
  },
  {
    key: 'more', title: 'همهٔ بخش‌ها', sub: 'فهرست کامل ۲۱ بخش برنامه', icon: 'apps-outline',
    target: { screen: 'More' },
    keywords: ['بیشتر', 'همه', 'بخش‌ها', 'فهرست', 'منوی کامل'],
  },
];

export type PageScore = { page: PageEntry; score: number; why: string };

/** رتبه‌بندی بخش‌ها برای یک عبارت */
export function matchPages(query: string, limit = 6): PageScore[] {
  const q = normalizeFa(query);
  if (q.length < 2) return [];
  const words = q.split(' ').filter((w) => w.length >= 2);
  const out: PageScore[] = [];
  PAGES.forEach((page) => {
    const title = normalizeFa(page.title);
    const sub = normalizeFa(page.sub);
    let score = 0;
    let why = '';
    if (title === q) { score += 240; why = 'عنوان بخش'; }
    else if (title.startsWith(q)) { score += 150; why = 'عنوان بخش'; }
    else if (title.includes(q)) { score += 110; why = 'عنوان بخش'; }
    if (sub.includes(q)) { score += 45; why = why || 'توضیح بخش'; }
    page.keywords.forEach((kwRaw) => {
      const kw = normalizeFa(kwRaw);
      if (kw === q) { score = Math.max(score + 90, 200); why = why || 'مترادف'; }
      else if (kw.startsWith(q)) { score += 70; why = why || 'مترادف'; }
      else if (kw.includes(q)) { score += 40; why = why || 'مترادف'; }
    });
    // تطبیق چندکلمه‌ای: همهٔ کلمات در عنوان/کلمات کلیدی باشند
    if (words.length > 1) {
      const hay = [title, sub, ...page.keywords.map(normalizeFa)].join(' ');
      if (words.every((w) => hay.includes(w))) { score += 50; why = why || 'چند کلمه'; }
    }
    if (score > 0) out.push({ page, score, why });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
