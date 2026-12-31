/**
 * مدیریار — تقویم قمری (هجری) و مناسبت‌های مذهبی
 *
 * چرا؟ کاربر خواست «مناسبت‌ها **و تعطیلات قمری** هم در تقویم باشند».
 *
 * روش کار (و محدودیتش، صادقانه):
 *  • اولویت اول: جدول تاریخ‌های **رسمی** در `lib/lunarData.ts` (سال‌های ۱۴۰۳ تا
 *    ۱۴۰۶ از تقویم رسمی کشور). برای این سال‌ها تاریخ هر مناسبت دقیقاً همان روز
 *    تعطیل رسمی است — بدون اختلاف.
 *  • اولویت دوم (سال‌های دیگر): محاسبهٔ حسابی/ام‌القری که با پرچم «تقریبی»
 *    (`approx`) برمی‌گردد و در رابط کاربری با نشان «≈» دیده می‌شود؛ این
 *    تاریخ‌ها می‌توانند ۱ روز با رؤیت هلال اختلاف داشته باشند.
 *  • هر روز می‌تواند بیش از یک مناسبت داشته باشد؛ خروجی آرایه است.
 */
import { LUNAR_BY_YEAR, OFFICIAL_LUNAR_YEARS } from './lunarData';
export { LUNAR_BY_YEAR, OFFICIAL_LUNAR_YEARS } from './lunarData';
export type { LunarDay } from './lunarData';
import { toGregorian } from './persian';

export type LunarEvent = { title: string; holiday: boolean; approx?: boolean };

/**
 * مناسبت‌های قمری برای «محاسبهٔ پشتیبان» — (ماه، روز) قمری → عنوان و تعطیل‌بودن.
 * فقط برای سال‌هایی به کار می‌رود که در `LUNAR_BY_YEAR` نیستند (خارج از ۱۴۰۳–۱۴۱۰).
 */
export const LUNAR_EVENTS: { m: number; d: number; title: string; holiday: boolean }[] = [
  { m: 1, d: 1, title: 'آغاز سال هجری قمری', holiday: false },
  { m: 1, d: 9, title: 'تاسوعای حسینی', holiday: true },
  { m: 1, d: 10, title: 'عاشورای حسینی', holiday: true },
  { m: 2, d: 20, title: 'اربعین حسینی', holiday: true },
  { m: 2, d: 28, title: 'رحلت پیامبر اکرم (ص) و شهادت امام حسن (ع)', holiday: true },
  { m: 2, d: 30, title: 'شهادت امام رضا (ع)', holiday: true },
  { m: 3, d: 8, title: 'شهادت امام حسن عسکری (ع)', holiday: true },
  { m: 3, d: 17, title: 'میلاد پیامبر اکرم (ص) و امام جعفر صادق (ع)', holiday: true },
  { m: 6, d: 3, title: 'شهادت حضرت فاطمه زهرا (س)', holiday: true },
  { m: 7, d: 13, title: 'ولادت امام علی (ع) — روز پدر', holiday: true },
  { m: 7, d: 27, title: 'مبعث پیامبر اکرم (ص)', holiday: true },
  { m: 8, d: 15, title: 'ولادت حضرت قائم (عج) — نیمهٔ شعبان', holiday: true },
  { m: 9, d: 1, title: 'آغاز ماه مبارک رمضان', holiday: false },
  { m: 9, d: 21, title: 'شهادت امام علی (ع)', holiday: true },
  { m: 10, d: 1, title: 'عید سعید فطر', holiday: true },
  { m: 10, d: 2, title: 'تعطیل عید سعید فطر', holiday: true },
  { m: 10, d: 25, title: 'شهادت امام جعفر صادق (ع)', holiday: true },
  { m: 12, d: 10, title: 'عید سعید قربان', holiday: true },
  { m: 12, d: 18, title: 'عید سعید غدیر خم', holiday: true },
];

/** شمارهٔ روز جولیَن از تاریخ میلادی */
export function gregorianToJDN(gy: number, gm: number, gd: number): number {
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  return gd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

/** تاریخ هجری قمری از شمارهٔ روز جولیَن (تقویم حسابی) */
export function jdnToIslamic(jdn: number): [number, number, number] {
  const l = jdn - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const m = Math.floor((24 * l3) / 709);
  const d = l3 - Math.floor((709 * m) / 24);
  const y = 30 * n + j - 30;
  return [y, m, d];
}

/** تاریخ قمری یک روز شمسی: [سال، ماه، روز] */
export function jalaliToIslamic(jy: number, jm: number, jd: number): [number, number, number] {
  const [gy, gm, gd] = toGregorian(jy, jm, jd);
  return jdnToIslamic(gregorianToJDN(gy, gm, gd));
}

const memo = new Map<number, Record<string, LunarEvent[]>>();

/** منبع تاریخ‌های قمری یک سال: «official» (تقویم رسمی) یا «approx» (محاسبه) */
export function lunarSource(jy: number): 'official' | 'approx' {
  return OFFICIAL_LUNAR_YEARS.includes(jy) ? 'official' : 'approx';
}

/** آیا تاریخ‌های این سال همه رسمی‌اند؟ */
export function lunarYearIsOfficial(jy: number): boolean {
  return !!LUNAR_BY_YEAR[jy] && OFFICIAL_LUNAR_YEARS.includes(jy);
}

/**
 * مناسبت‌های قمری کل یک سال شمسی — کلید نقشه «MM-DD» شمسی است.
 * یک‌بار محاسبه و بعد از حافظه خوانده می‌شود (سال تحصیلی هزاران بار رندر می‌شود).
 */
export function lunarEventsForYear(jy: number): Record<string, LunarEvent[]> {
  const hit = memo.get(jy);
  if (hit) return hit;

  const table = LUNAR_BY_YEAR[jy];
  if (table) {
    const out: Record<string, LunarEvent[]> = {};
    for (const key of Object.keys(table)) {
      out[key] = table[key].map((x) => ({ title: x.t, holiday: !!x.h, approx: !!x.a }));
    }
    memo.set(jy, out);
    return out;
  }

  // پشتیبان: محاسبهٔ حسابی برای سال‌های بیرون از جدول
  const out: Record<string, LunarEvent[]> = {};
  for (let m = 1; m <= 12; m++) {
    const len = m <= 6 ? 31 : m <= 11 ? 30 : 30;
    for (let d = 1; d <= len; d++) {
      let im = 0;
      let id = 0;
      try {
        const [, mm, dd] = jalaliToIslamic(jy, m, d);
        im = mm;
        id = dd;
      } catch {
        continue;
      }
      const list = LUNAR_EVENTS.filter((e) => e.m === im && e.d === id);
      if (!list.length) continue;
      out[`${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`] = list.map((e) => ({
        title: e.title,
        holiday: e.holiday,
        approx: true,
      }));
    }
  }
  memo.set(jy, out);
  return out;
}

/** مناسبت‌های یک روز مشخص شمسی */
export function lunarEventsForDay(jy: number, m: number, d: number): LunarEvent[] {
  const key = `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return lunarEventsForYear(jy)[key] || [];
}

/** آیا این روز تعطیل قمری است؟ (برای رنگ و برچسب تقویم) */
export function isLunarHoliday(jy: number, m: number, d: number): boolean {
  return lunarEventsForDay(jy, m, d).some((e) => e.holiday);
}

/** شمار تعطیلات قمری یک سال — برای گزارش «تقویم امسال» و آزمون‌ها */
export function lunarHolidayCount(jy: number): number {
  return Object.values(lunarEventsForYear(jy)).filter((list) => list.some((e) => e.holiday)).length;
}
