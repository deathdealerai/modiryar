/**
 * مدیریار — خروجی PDF در نسخهٔ وب
 *
 * مرورگرها اجازهٔ نوشتن فایل PDF دلخواه در حافظهٔ دستگاه را نمی‌دهند؛ راه
 * استاندارد «چاپ → Save as PDF» است. پس سند HTML در یک iframe پنهان ساخته
 * می‌شود و پنجرهٔ چاپ مرورگر باز می‌شود (کاربر «Save as PDF» را می‌زند).
 * روی اندروید/iOS نسخهٔ بومی (`reportPdf.ts`) فایل PDF واقعی می‌سازد.
 */
import { reportHtml, safeFileName, type PdfDoc } from './reportHtml';

export type PdfExportMode = 'save' | 'share' | 'print';
export type PdfExportResult = 'saved' | 'shared' | 'printed' | 'failed';

export const REPORTS_DIR = '';

function printHtml(html: string): boolean {
  if (typeof document === 'undefined') return false;
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '-10000px';
  frame.style.width = '820px';
  frame.style.height = '1160px';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  if (!win) {
    document.body.removeChild(frame);
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  const go = () => {
    try {
      win.focus();
      win.print();
    } catch {
      /* بی‌صدا */
    }
    setTimeout(() => {
      if (frame.parentNode) frame.parentNode.removeChild(frame);
    }, 60000);
  };
  // یک تیک صبر تا چیدمان و فونت‌ها آماده شوند
  setTimeout(go, 350);
  return true;
}

/** دانلود نسخهٔ HTML سند (پشتیبان برای وقتی چاپ مرورگر مسدود است) */
function downloadHtml(html: string, name: string): boolean {
  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFileName(name, 'html');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

export async function exportPdfDoc(
  doc: PdfDoc,
  baseName: string,
  mode: PdfExportMode = 'print',
  opts: { font?: string; brand?: string } = {},
): Promise<PdfExportResult> {
  const html = reportHtml(doc, opts);
  if (mode === 'save') {
    // «ذخیره» در وب = دانلود سند قابل‌چاپ + باز شدن پنجرهٔ چاپ برای Save as PDF
    downloadHtml(html, baseName);
    return printHtml(html) ? 'saved' : 'failed';
  }
  if (mode === 'share') {
    try {
      const nav: any = typeof navigator !== 'undefined' ? navigator : null;
      if (nav?.share && nav?.canShare) {
        const file = new File([new Blob([html], { type: 'text/html' })], safeFileName(baseName, 'html'), {
          type: 'text/html',
        });
        if (nav.canShare({ files: [file] })) {
          await nav.share({ files: [file], title: doc.title });
          return 'shared';
        }
      }
    } catch {
      /* می‌افتیم روی چاپ */
    }
    downloadHtml(html, baseName);
    return 'shared';
  }
  return printHtml(html) ? 'printed' : 'failed';
}

export function reportsFolder(): string {
  return '';
}

export async function listSavedReports(): Promise<{ name: string; uri: string; size: number }[]> {
  return [];
}
