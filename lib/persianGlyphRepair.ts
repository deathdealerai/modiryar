/**
 * مدیریار — ترمیم «گلیف‌های خراب» در لایهٔ متنی PDF
 *
 * مسئله (واقعی، از کاربرگ‌های دبیر): بعضی نرم‌افزارهای تولید کاربرگ، فونت فارسی را
 * subset می‌کنند و جدول `ToUnicode` را با کدهای بی‌معنی (بازهٔ U+FE00 تا U+FE6F)
 * پر می‌کنند. نتیجه: PDF روی صفحه درست دیده می‌شود ولی متنِ داخلش «︿﹬دریز»
 * استخراج می‌شود — یعنی نام دانش‌آموز و سرستون‌ها به‌هم می‌ریزد.
 *
 * راه‌حل: نگاشت این کدها به حرف فارسی که با **هم‌ریختی گلیف** به دست آمده است
 * (گلیف هر کد از فونت جاسازی‌شده با forms فونت Vazirmatn مقایسه و بهترین تطبیق
 * انتخاب شد؛ اطمینان ۰٫۸۲ تا ۰٫۹۹). جدول برای هر ۶ کاربرگ آزمون‌شده یکسان بود.
 *
 * اصول ایمنی:
 *  • ترمیم فقط وقتی انجام می‌شود که متن **واقعاً** خراب باشد (`hasBrokenGlyphs`)،
 *    پس متن سالمِ PDFهای دیگر دست‌نخورده می‌ماند.
 *  • تبدیل فقط حرف‌به‌حرف است و ترتیب را تغییر نمی‌دهد؛ برگرداندن راست‌به‌چپ و
 *    تشخیص ستون‌ها همان‌جا که بود (`lib/pdfLayout.ts`) انجام می‌شود.
 *  • هیچ وابستگی/فونت/اینترنتی لازم نیست.
 */

/** جدول «کد خرابِ ToUnicode → حرف فارسی» (از تطبیق گلیف) */
const GLYPH_MAP: Record<string, string> = {
  '\uFE00': 'ا',
  '\uFE09': 'ب',
  '\uFE0A': 'ب',
  '\uFE0B': 'ب',
  '\uFE0E': 'پ',
  '\uFE0F': 'ت',
  '\uFE10': 'ت',
  '\uFE11': 'ت',
  '\uFE16': 'ج',
  '\uFE17': 'ج',
  '\uFE1C': 'ح',
  '\uFE1D': 'ح',
  '\uFE1E': 'خ',
  '\uFE20': 'خ',
  '\uFE21': 'د',
  '\uFE23': 'ر',
  '\uFE24': 'ز',
  '\uFE27': 'س',
  '\uFE28': 'س',
  '\uFE29': 'ش',
  '\uFE2A': 'ش',
  '\uFE2B': 'ش',
  '\uFE2E': 'ص',
  '\uFE31': 'ض',
  '\uFE32': 'ض',
  '\uFE34': 'ط',
  '\uFE35': 'ط',
  '\uFE37': 'ظ',
  '\uFE3A': 'ع',
  '\uFE3B': 'ع',
  '\uFE3D': 'غ',
  '\uFE3F': 'ف',
  '\uFE40': 'ف',
  '\uFE41': 'ف',
  '\uFE46': 'ق',
  '\uFE47': 'ق',
  '\uFE49': 'لا',
  '\uFE4B': 'ک',
  '\uFE4D': 'گ',
  '\uFE4E': 'گ',
  '\uFE4F': 'ل',
  '\uFE51': 'لا',
  '\uFE5A': 'ل',
  '\uFE5B': 'ل',
  '\uFE5C': 'م',
  '\uFE5D': 'م',
  '\uFE5E': 'م',
  '\uFE5F': 'ن',
  '\uFE60': 'ن',
  '\uFE61': 'ن',
  '\uFE62': 'و',
  '\uFE64': 'ه',
  '\uFE67': 'ه',
  '\uFE68': 'ه',
  '\uFE69': 'ی',
  '\uFE6A': 'ی',
  '\uFE6B': 'ی',
  '\uFE6C': 'ی',
  '\uFE6F': 'ئ',
};

const JUNK_RE = /[\uFE00-\uFE6F\uE000-\uF8FF]/;

/** آیا این متن گلیف خراب دارد؟ (آستانهٔ محافظه‌کارانه تا متن سالم آسیب نبیند) */
export function hasBrokenGlyphs(s: string): boolean {
  if (!s) return false;
  let junk = 0;
  let letters = 0;
  const seen = new Set<string>();
  for (const ch of s) {
    const o = ch.charCodeAt(0);
    if ((o >= 0xFE00 && o <= 0xFE6F) || (o >= 0xE000 && o <= 0xF8FF)) {
      junk++;
      seen.add(ch);
    } else if (ch.trim()) letters++;
  }
  if (junk < 3 || seen.size < 3) return false;
  return junk / (junk + letters) >= 0.12;
}

/**
 * ترمیم متن: هر کد خراب به حرفش تبدیل می‌شود.
 * خروجی برای متن‌هایی که خراب نیستند عیناً همان ورودی است.
 */
export function repairGlyphText(s: string): string {
  if (!s) return s;
  let out = '';
  for (const ch of s) {
    const rep = GLYPH_MAP[ch];
    out += rep === undefined ? ch : rep;
  }
  return out;
}

/** ترمیم شرطی: فقط اگر متن خراب باشد (برای استفاده در مسیر استخراج PDF) */
export function repairIfBroken(s: string): string {
  return hasBrokenGlyphs(s) ? repairGlyphText(s) : s;
}

/**
 * تشخیص خرابی در سطح **صفحه** (نه هر آیتم).
 * pdf.js متن را تکه‌تکه می‌دهد؛ یک آیتم ممکن است فقط دو گلیف خراب داشته باشد،
 * ولی همان دو گلیف در کل صفحه صدها بار تکرار می‌شوند. پس تصمیم را روی متن کل
 * صفحه می‌گیریم و بعد همهٔ آیتم‌های همان صفحه را یک‌جا ترمیم می‌کنیم.
 */
export function pageHasBrokenGlyphs(parts: string[]): boolean {
  let junk = 0;
  let letters = 0;
  const seen = new Set<string>();
  for (const s of parts) {
    if (!s) continue;
    for (const ch of s) {
      const o = ch.charCodeAt(0);
      if ((o >= 0xfe00 && o <= 0xfe6f) || (o >= 0xe000 && o <= 0xf8ff)) {
        junk++;
        seen.add(ch);
      } else if (ch.trim()) letters++;
    }
  }
  if (junk < 3 || seen.size < 2) return false;
  return junk / (junk + letters) >= 0.08;
}

/**
 * ترمیم فهرست آیتم‌های متنی PDF (اگر صفحه خراب باشد) — بدون تغییر مختصات.
 * در مسیر استخراج، پیش از ساخت جدول صدا زده می‌شود.
 */
export function repairItems<T extends { str: string }>(items: T[]): T[] {
  if (!items.length) return items;
  if (!pageHasBrokenGlyphs(items.map((i) => i.str))) return items;
  return items.map((it) => ({ ...it, str: repairGlyphText(it.str) }));
}

/** تعداد کدهای جدول — برای تست نگهبان */
export const GLYPH_MAP_SIZE = Object.keys(GLYPH_MAP).length;
