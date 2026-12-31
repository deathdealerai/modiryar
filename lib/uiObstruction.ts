/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * «مانع پایین صفحه» — هماهنگی بین نوارهای شناور (مثل نوار نصب PWA) و دکمهٔ
 * شناور «+» (FAB).
 *
 * باگ واقعی: در نسخهٔ وب، نوار «مدیریار را نصب کن» تمام عرض پایین صفحه را
 * می‌گرفت و روی دکمهٔ «+» می‌نشست؛ نتیجه اینکه تا بستن نوار، افزودن
 * دانش‌آموز/رکورد با دکمهٔ اصلی ممکن نبود. حالا هر نوار شناور ارتفاع خودش را
 * اعلام می‌کند و FAB بالاتر از آن می‌نشیند.
 */
let obstruction = 0;
const listeners = new Set<() => void>();

/** ارتفاع نوار شناور از پایین صفحه (px)؛ ۰ = نواری نیست */
export function setBottomObstruction(px: number): void {
  const next = Math.max(0, Math.round(px || 0));
  if (next === obstruction) return;
  obstruction = next;
  listeners.forEach((fn) => {
    try { fn(); } catch { /* شنوندهٔ خراب بقیه را متوقف نکند */ }
  });
}

export function getBottomObstruction(): number {
  return obstruction;
}

export function subscribeBottomObstruction(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
