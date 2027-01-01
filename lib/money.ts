import { toEn, toFa } from './persian';

/** جداکنندهٔ هزارگان فارسی (٬) + ارقام فارسی */
export function faMoney(n: number): string {
  const v = Math.round(Number(n) || 0);
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return `${v < 0 ? '-' : ''}${toFa(s)}`;
}

/** «۱٬۲۰۰٬۰۰۰ تومان» */
export function faToman(n: number): string {
  return `${faMoney(n)} تومان`;
}

/** استخراج عدد از هر ورودی کاربر (فارسی/عربی/لاتین با جداکننده) */
export function parseMoney(t: string): number {
  if (!t) return 0;
  const en = toEn(String(t)).replace(/٫/g, '.').replace(/[^\d.-]/g, '');
  const n = Number(en);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** خلاصهٔ کوتاه مبالغ بزرگ برای کارت‌ها */
export function shortMoney(n: number): string {
  const v = Math.round(Number(n) || 0);
  if (Math.abs(v) >= 1_000_000_000) return `${toFa((v / 1_000_000_000).toFixed(1)).replace('.', '٫')} میلیارد`;
  if (Math.abs(v) >= 1_000_000) return `${toFa((v / 1_000_000).toFixed(1)).replace('.', '٫')} میلیون`;
  if (Math.abs(v) >= 1000) return `${toFa(Math.round(v / 1000).toString())} هزار`;
  return faMoney(v);
}
