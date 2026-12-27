/**
 * مدیریار — «برنامهٔ پیام‌های روزانه» (خالص، بدون وابستگی به React Native)
 *
 * چرا جدا؟ این بخش باید در آزمون‌های Node بدون شبیه‌سازی React Native
 * اجرا شود؛ زمان‌بندی واقعی در `dailyMessages.ts` انجام می‌شود.
 */

export const DAILY_KEY = 'modiryar.daily.v1';
export const DAILY_KIND = 'modiryar-daily';
export const DAILY_CHANNEL_ID = 'modiryar-daily-v1';

export type DailyConfig = { enabled: boolean };

/** پیش‌فرض: روشن (با اجازهٔ اعلان از سوی کاربر) */
export const DEFAULT_DAILY: DailyConfig = { enabled: true };

/** شمارهٔ روز هفته در expo: ۱=یکشنبه … ۷=شنبه */
export const WD = { sun: 1, mon: 2, tue: 3, wed: 4, thu: 5, fri: 6, sat: 7 } as const;

export type DailyMessage = {
  id: string;
  weekday: number;
  hour: number;
  minute: number;
  title: string;
  body: string;
  /** برای نمایش در تنظیمات */
  label: string;
};

/**
 * متن اعلان‌ها — کوتاه، روشن و بدون واژه‌های اضافی.
 * (اصلاح درخواست کاربر: هیچ واژهٔ زائد/غلط تایپی در متن اعلان نباشد)
 */
export const MORNING_TEXT = { title: 'صبح بخیر', body: 'برنامهٔ امروزت رو چک کردی؟' };
export const EVENING_TEXT = { title: 'وقت بخیر', body: 'برنامهٔ فردا رو تنظیم کردی؟' };
export const WEEKLY_TEXT = { title: 'گزارش هفتگی', body: 'گزارش این هفته آماده است؛ یک صفحه برای گروه مدرسه.' };

/** نسخهٔ متن اعلان‌ها — با تغییر متن، زمان‌بندی قبلی جایگزین می‌شود */
export const DAILY_TEXT_VERSION = 2;

/**
 * شناسه‌هایی که مالِ همین نسخهٔ برنامه‌اند و نباید پاک شوند.
 * (آلارم‌های تقویم جدا مدیریت می‌شوند.)
 */
export const KEEP_KINDS = [DAILY_KIND, 'modiryar-alarm', 'modiryar-alarm-test'];
/** الگوی شناسهٔ اعلان‌های بیلدهای قدیمی (برند/نسخهٔ پیشین) */
export const LEGACY_KIND_PATTERN = /daily|remind|moallem|moallemyar|notif/i;

/**
 * آیا این اعلان زمان‌بندی‌شده از بیلدهای قدیمی است و باید پاک شود؟
 *
 * چرا لازم است؟ کاربر روی گوشی اعلانی با متن قدیمی و شناسهٔ قدیمی می‌دید که
 * با همگام‌سازی لغو نمی‌شد، چون `kind` آن با شناسهٔ فعلی یکی نبود.
 */
export function shouldPurgeNotification(data: unknown): boolean {
  const kind = typeof (data as any)?.kind === 'string' ? String((data as any).kind) : '';
  if (!kind) return true; // اعلان‌های بیلدهای قدیمی که شناسه نداشتند
  if (KEEP_KINDS.includes(kind)) return false;
  return LEGACY_KIND_PATTERN.test(kind);
}

/** فهرست کامل پیام‌های هفتگی (خالص و آزمون‌پذیر) */
export function dailyMessages(): DailyMessage[] {
  const out: DailyMessage[] = [];
  // شنبه تا چهارشنبه — ۸:۰۰ صبح
  [WD.sat, WD.sun, WD.mon, WD.tue, WD.wed].forEach((weekday, i) => {
    out.push({
      id: `morning-${weekday}`,
      weekday, hour: 8, minute: 0,
      ...MORNING_TEXT,
      label: ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه'][i],
    });
  });
  // جمعه تا سه‌شنبه — ۱۸:۰۰
  [WD.fri, WD.sat, WD.sun, WD.mon, WD.tue].forEach((weekday, i) => {
    out.push({
      id: `evening-${weekday}`,
      weekday, hour: 18, minute: 0,
      ...EVENING_TEXT,
      label: ['جمعه', 'شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه'][i],
    });
  });
  // پنجشنبه — گزارش هفته
  out.push({
    id: `weekly-${WD.thu}`,
    weekday: WD.thu, hour: 18, minute: 0,
    ...WEEKLY_TEXT,
    label: 'پنجشنبه',
  });
  return out;
}

/** سه ردیف خلاصه برای نمایش در تنظیمات */
export function dailySummary(): { when: string; text: string }[] {
  return [
    { when: 'شنبه تا چهارشنبه · ۸:۰۰ صبح', text: `${MORNING_TEXT.title}، ${MORNING_TEXT.body}` },
    { when: 'جمعه تا سه‌شنبه · ۱۸:۰۰', text: `${EVENING_TEXT.title} ${EVENING_TEXT.body}` },
    { when: 'پنجشنبه · ۱۸:۰۰', text: `${WEEKLY_TEXT.body}` },
  ];
}

