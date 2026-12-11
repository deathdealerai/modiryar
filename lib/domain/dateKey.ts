/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * ابزارهای خالص «کلید تاریخ» شمسی (YYYY-MM-DD).
 * قبلاً همین محاسبات به‌صورت پراکنده داخل صفحه‌ها تکرار می‌شد؛
 * حالا یک پیاده‌سازی واحد و قابل تست وجود دارد. خروجی عیناً همان است.
 */
import { toEn, toFa, jMonths } from '../persian';
import { todayJalali } from '../persian';
import { jalaliKey } from '../persian';

/** فقط رقم‌ها و خط تیره را نگه می‌دارد: «۱۴۰۵/۰۹/۱۸» → «1405-09-18» */
export function toDateKeyDigits(input: string | undefined | null): string {
  return toEn(String(input || '')).replace(/[^\d-]/g, '');
}

/** کلید امروز به شکل YYYY-MM-DD */
export function todayDateKey(): string {
  const [y, m, d] = todayJalali();
  return jalaliKey(y, m, d);
}

/** کلید تاریخ ورودی کاربر، و در صورت خالی بودن، کلید امروز */
export function normalizeDateKey(input: string | undefined | null, fallback: string = todayDateKey()): string {
  return toDateKeyDigits(input) || fallback;
}

/** «۱۴۰۵-۰۹-۱۸» → «۱۸ آذر ۱۴۰۵» (ارقام فارسی) */
export function prettyDateKey(key: string): string {
  const [y, m, d] = String(key || '').split('-').map((x) => Number(x));
  if (!y || !m || !d) return key || '—';
  return `${toFa(String(d))} ${jMonths[m - 1] ?? ''} ${toFa(String(y))}`;
}
