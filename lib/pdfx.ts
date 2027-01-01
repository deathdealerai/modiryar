/**
 * استخراج ردیف‌های متنی از PDF — نسخهٔ بومی (اندروید/iOS)
 *
 * pdf.js نسخهٔ legacy با «fake worker» درون باندل اجرا می‌شود.
 * بارگذاری به‌صورت تنبل (dynamic import) انجام می‌گیرد تا زمان باز شدن برنامه زیاد نشود.
 * پیش‌نیازهای Hermes در lib/pdfShims نصب می‌شوند.
 */
import { buildRows, TextItem, rowsQuality } from './pdfLayout';
import { repairItems } from './persianGlyphRepair';
import { extractActualTextPages } from './pdfActualText';
import { parseStudentGrid } from './smartParse';

/**
 * سقف زمانی موتور pdf.js.
 * ۱٫۳٫۹ روی اندروید نشان داد که بارگذاری pdf.js ۴ در حالت «fake worker» می‌تواند
 * هرگز پاسخ ندهد؛ چون انتظارش بی‌سقف بود، دکمهٔ «وارد کردن اطلاعات» تا ابد
 * «در حال خواندن…» می‌ماند. حالا هر انتظار برای pdf.js سقف دارد.
 */
const PDFJS_TIMEOUT_MS = 6000;

function withTimeout<T>(work: Promise<T>, ms: number, tag: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      reject(new Error(tag));
    }, ms);
    work.then(
      (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } },
      (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } },
    );
  });
}

/**
 * آیا نتیجهٔ خوانندهٔ داخلی (ActualText) به‌قدری کامل است که نیازی به pdf.js نباشد؟
 * اگر از روی همین ردیف‌ها حتی یک دانش‌آموز شناخته شود، یعنی کل سند خوانده شده و
 * بارگذاری موتور سنگین pdf.js هیچ سودی ندارد.
 */
function altIsUsable(rows: string[][]): boolean {
  if (!rows.length) return false;
  try {
    return parseStudentGrid(rows).students.length > 0;
  } catch {
    return false;
  }
}

type Pdfjs = any;
let loading: Promise<Pdfjs> | null = null;

async function loadPdfjs(): Promise<Pdfjs> {
  if (!loading) {
    loading = (async () => {
      await import('./pdfShims');
      const pdfjs: Pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const worker: any = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
      // worker در همان رشتهٔ اجرا (fake worker) — بدون فایل جداگانه
      (globalThis as any).pdfjsWorker = worker;
      try { pdfjs.GlobalWorkerOptions.workerSrc = ''; } catch {}
      return pdfjs;
    })();
  }
  try {
    return await loading;
  } catch (e) {
    loading = null;
    throw new Error('pdf-unsupported');
  }
}

/** روش اول: خواندن مستقیم محتوای صفحه (ActualText + ToUnicode) */
function rowsFromActualText(bytes: Uint8Array): string[][] {
  const pages = extractActualTextPages(bytes);
  const rows: string[][] = [];
  for (const p of pages) rows.push(...buildRows(p.items as TextItem[]));
  return rows;
}

export async function extractPdfRows(data: Uint8Array | ArrayBuffer): Promise<string[][]> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let best: string[][] = [];
  let bestScore = -1;
  try {
    const alt = rowsFromActualText(bytes);
    if (alt.length) {
      // مسیر سریع و همیشه‌کارا: سند کامل خوانده شد ⇒ pdf.js لازم نیست
      if (altIsUsable(alt)) return alt;
      best = alt;
      bestScore = rowsQuality(alt);
    }
  } catch {
    /* ادامه با pdf.js */
  }
  try {
    const rows = await withTimeout(extractWithPdfJs(bytes), PDFJS_TIMEOUT_MS, 'pdfjs-timeout');
    const sc = rowsQuality(rows);
    if (sc > bestScore) {
      best = rows;
      bestScore = sc;
    }
  } catch (e) {
    if (!best.length) throw e;
  }
  return best;
}

async function extractWithPdfJs(bytes: Uint8Array): Promise<string[][]> {
  const pdfjs = await loadPdfjs();
  const doc = await pdfjs.getDocument({
    data: bytes,
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise;

  const out: string[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc: any = await page.getTextContent();
    const items: TextItem[] = (tc.items as any[])
      .filter((it) => typeof it?.str === 'string')
      .map((it) => ({
        str: it.str,
        x: it.transform?.[4] ?? 0,
        y: it.transform?.[5] ?? 0,
        w: it.width || 0,
        h: Math.abs(it.height || (it.transform?.[3] ?? 10)) || 10,
      }));
    out.push(...buildRows(repairItems(items)));
    try { page.cleanup?.(); } catch {}
  }
  try { await doc.destroy?.(); } catch {}
  return out;
}

export const canExtractPdf = true;
