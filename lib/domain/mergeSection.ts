/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * ادغام «غیرمخرب» دو نسخهٔ یک بخش داده.
 *
 * چرا لازم است؟ هر زبانه/پنجرهٔ برنامه نسخهٔ خودش از داده را در حافظه دارد و
 * هنگام هر تغییر، «کل بخش» را می‌نویسد. اگر دو زبانه هم‌زمان باز باشند،
 * زبانهٔ قدیمی نسخهٔ کهنهٔ خود را می‌نویسد و تغییر زبانهٔ دیگر بی‌صدا از بین
 * می‌رود (باگ واقعی: دانش‌آموز افزوده در زبانهٔ الف با ذخیره در زبانهٔ ب
 * ناپدید شد). این ماژول قاعدهٔ ادغام را می‌دهد: هیچ رکوردی دور ریخته نمی‌شود.
 *
 * قاعده‌ها (خالص، بدون وابستگی):
 *   • آرایهٔ رکوردهای «id دار» → اجتماع بر اساس id؛ در تعارض، نسخهٔ تازه‌تر (incoming) برنده است.
 *   • آرایهٔ مقدارهای ساده → اجتماع بی‌تکرار.
 *   • شیء ↔ شیء → ادغام کلیدها با همان قاعده، تا ۴ سطح (حضور: تاریخ ← کلاس ← دانش‌آموز).
 *   • ناسازگاری نوع یا مقدار غیرقابل ادغام → نسخهٔ تازه‌تر می‌ماند.
 */

export const MERGE_MAX_DEPTH = 4;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** رکورد «id دار» است؟ */
const hasId = (v: unknown): v is Record<string, unknown> & { id: string } =>
  isPlainObject(v) && (typeof v.id === 'string' || typeof v.id === 'number');

function mergeObject(base: Record<string, unknown>, incoming: Record<string, unknown>, depth: number): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  Object.keys(incoming).forEach((k) => {
    out[k] = k in base ? mergeValue(base[k], incoming[k], depth + 1) : incoming[k];
  });
  return out;
}

function mergeArrays(base: unknown[], incoming: unknown[], depth: number): unknown[] {
  if (!base.length) return incoming.slice();
  if (!incoming.length) return base.slice();
  // آرایهٔ رکوردهای id دار → اجتماع بر اساس id (ترتیب: پایه، سپس تازه‌ها)
  if (base.every(hasId) || incoming.every(hasId)) {
    const out: unknown[] = [];
    const index = new Map<string, number>();
    base.forEach((item) => {
      if (!hasId(item)) { out.push(item); return; }
      index.set(String(item.id), out.length);
      out.push(item);
    });
    incoming.forEach((item) => {
      if (!hasId(item)) { out.push(item); return; }
      const at = index.get(String(item.id));
      if (at === undefined) {
        index.set(String(item.id), out.length);
        out.push(item);
      } else {
        out[at] = mergeValue(out[at], item, depth + 1); // همان رکورد: ادغام درونی (مثلاً students)
      }
    });
    return out;
  }
  // آرایهٔ مقدارهای ساده → اجتماع بی‌تکرار
  if (base.every((v) => !isPlainObject(v) && !Array.isArray(v)) && incoming.every((v) => !isPlainObject(v) && !Array.isArray(v))) {
    const seen = new Set(base.map((v) => JSON.stringify(v)));
    const out = base.slice();
    incoming.forEach((v) => {
      const k = JSON.stringify(v);
      if (!seen.has(k)) { seen.add(k); out.push(v); }
    });
    return out;
  }
  // آرایهٔ ناهمگون → تازه‌تر
  return incoming.slice();
}

function mergeValue(base: unknown, incoming: unknown, depth: number): unknown {
  if (base === undefined) return incoming;
  if (incoming === undefined) return base;
  if (depth > MERGE_MAX_DEPTH) return incoming;
  if (Array.isArray(base) && Array.isArray(incoming)) return mergeArrays(base, incoming, depth);
  if (isPlainObject(base) && isPlainObject(incoming)) return mergeObject(base, incoming, depth);
  // مقدار ساده یا نوع ناسازگار → نسخهٔ تازه‌تر
  return incoming;
}

/**
 * ادغام نسخهٔ ذخیره‌شده (base) با نسخهٔ تازه (incoming).
 * خروجی همیشه شامل هر دو طرف است؛ هیچ داده‌ای دور ریخته نمی‌شود.
 */
export function mergeSection<T>(base: unknown, incoming: T): T {
  return mergeValue(base, incoming, 0) as T;
}
