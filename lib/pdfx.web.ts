/**
 * استخراج ردیف‌های متنی از PDF — نسخهٔ وب
 * pdf.js در باندل و به‌صورت «fake worker» اجرا می‌شود؛ ساخت جدول در lib/pdfLayout انجام می‌گیرد.
 */
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
// pdf.js نسخهٔ ۴ فقط build ماژولی (.mjs) دارد؛ worker در همین رشتهٔ اجرا («fake worker»)
// با گذاشتن globalThis.pdfjsWorker فعال می‌شود — همان الگوی رسمی pdf.js برای باندلرها.
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
(globalThis as any).pdfjsWorker = pdfjsWorker;
import { buildRows, TextItem, rowsQuality } from './pdfLayout';
import { repairItems } from './persianGlyphRepair';
import { extractActualTextPages } from './pdfActualText';
import { parseStudentGrid } from './smartParse';

/** سقف زمانی pdf.js — تا هیچ‌گاه «در حال خواندن…» بی‌پایان نماند (رجوع: ۱٫۳٫۹ اندروید) */
const PDFJS_TIMEOUT_MS = 8000;

function withTimeout<T>(work: Promise<T>, ms: number, tag: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => { if (done) return; done = true; reject(new Error(tag)); }, ms);
    work.then(
      (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } },
      (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } },
    );
  });
}

/** اگر خوانندهٔ داخلی سند را کامل خواند، سراغ pdf.js نمی‌رویم */
function altIsUsable(rows: string[][]): boolean {
  if (!rows.length) return false;
  try {
    return parseStudentGrid(rows).students.length > 0;
  } catch {
    return false;
  }
}

(pdfjsLib as any).GlobalWorkerOptions.workerSrc = '';

/**
 * روش اول: خواندن مستقیم محتوای صفحه (ActualText + ToUnicode) — برای PDFهایی که
 * فونت‌شان subset و ToUnicode خراب دارند (خروجی نرم‌افزارهای مدرسه/سیدا).
 */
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
      if (altIsUsable(alt)) return alt;
      best = alt;
      bestScore = rowsQuality(alt);
    }
  } catch {
    // اگر روش ActualText شکست خورد، بی‌صدا سراغ pdf.js می‌رویم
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
  const doc = await (pdfjsLib as any).getDocument({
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
