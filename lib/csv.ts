import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
/**
 * pdf.js سنگین است؛ مثل xlsx فقط هنگام خواندن فایل PDF بارگذاری می‌شود
 * (نسخهٔ ۱٫۰٫۱۷: باندل اولیهٔ وب صدها کیلوبایت سبک‌تر شد).
 */
let pdfModule: Promise<typeof import('./pdfx')> | null = null;
const loadPdf = () => (pdfModule ??= import('./pdfx'));
const extractPdfRows = async (bytes: Uint8Array): Promise<string[][]> => (await loadPdf()).extractPdfRows(bytes);
import { parseStudentGrid, rowsToStudents, toEnDigits, ParsedStudent, Mapping, SheetMeta } from './smartParse';
import { detectStudentsFileKind, sheetSignature } from './fileType';

export type { ParsedStudent, Mapping, SheetMeta };
export { detectSheetMeta, classKey } from './smartParse';
export { rowsToStudents, toEnDigits };
export { parseStudentGrid };

/** متن CSV/TSV (فایل یا چسبانده‌شده) را به شبکهٔ متنی تبدیل می‌کند */
export function csvTextToGrid(text: string): string[][] {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  return clean
    .split(/\r?\n/)
    .map((line) => splitCsvLine(line))
    .filter((r) => r.some((c) => String(c).trim()));
}

/** یک بار تجزیهٔ شبکه: دانش‌آموزان + سرصفحهٔ سند (کلاس/شعبه) */
function analyzeGrid(grid: string[][]): { students: ParsedStudent[]; sheet: SheetMeta | undefined } {
  const parsed = parseStudentGrid(grid);
  return { students: parsed.students, sheet: parsed.sheet };
}

/** متن CSV/TSV چسبانده‌شده را به دانش‌آموز تبدیل می‌کند (سازگار با نسخهٔ قبل) */
export function parseStudents(text: string): ParsedStudent[] {
  return rowsToStudents(csvTextToGrid(text));
}

/**
 * «امضای فایل» و تشخیص نوع از lib/fileType می‌آید: فایل خراب یا فایلی با پسوند
 * اشتباه، در پارسر اکسل به‌صورت «متن» تفسیر می‌شد و یک ردیف بی‌معنا نشان می‌داد.
 * به‌علاوه از ۱٫۳٫۱۰ نوع فایل از روی خودِ بایت‌ها هم تشخیص می‌شود، چون پنجرهٔ
 * فایل اندروید برای فایل‌های تلگرام/دانلودها گاهی نام و MIME درست نمی‌دهد.
 */
const fileSignature = sheetSignature;

/**
 * سقف زمانی خواندن فایل. هرگز نباید «در حال خواندن…» بی‌پایان بماند
 * (باگ واقعی ۱٫۳٫۹ روی اندروید).
 */
const READ_TIMEOUT_MS = 30000;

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

/** آیا این فایل متنی است (CSV/TSV/TXT) و باید با متن‌خوان خوانده شود؟ */
const isTextFile = (name: string, mime?: string): boolean =>
  /\.(csv|tsv|txt)$/i.test(name || '') || /^text\//.test(mime || '');

/** جداسازی سلول‌های CSV با احترام به نقل‌قول ("...") */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (!q && (ch === ',' || ch === ';' || ch === '\t' || ch === '\u060c')) {
      out.push(cur.trim()); cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/**
 * بارگذاری تنبل xlsx — نسخهٔ ۱٫۰٫۱۰
 * قبلاً xlsx به‌صورت ایمپورت ایستا در باندل اصلی بود و حجم اولیهٔ وب را
 * بالا می‌برد؛ حالا فقط هنگام خواندن فایل اکسل دانلود می‌شود.
 */
async function loadXLSX(): Promise<any> {
  const mod: any = await import('xlsx');
  return (mod as any).default || mod;
}

/** خواندن همهٔ شیت‌ها به‌صورت شبکهٔ متنی (برای تشخیص هوشمند ستون‌ها) */
async function workbookToGrid(data: any, type: 'array' | 'base64' | 'string'): Promise<string[][]> {
  const XLSX = await loadXLSX();
  const wb = XLSX.read(data, { type, cellDates: false, raw: false });
  const grid: string[][] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows: any[][] = (XLSX.utils as any).sheet_to_json(ws, { header: 1, blankrows: false, defval: '' });
    for (const r of rows) grid.push((r || []).map((c: any) => (c == null ? '' : String(c))));
  }
  return grid;
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Map<string, number>();
  for (let i = 0; i < chars.length; i++) lookup.set(chars[i], i);
  const out: number[] = [];
  let buffer = 0, bits = 0;
  for (const ch of clean) {
    if (ch === '=') break;
    const v = lookup.get(ch);
    if (v === undefined) continue;
    buffer = (buffer << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buffer >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}

export type PickResult = {
  students: ParsedStudent[];
  /** شبکهٔ متنی خام فایل (برای پیش‌نمایش و تغییر ترتیب نام) */
  grid: string[][];
  /** نام فایل انتخاب‌شده */
  fileName?: string;
  /** سرصفحهٔ سند: کلاس/شعبه، پایه، مدرسه، سال تحصیلی، نام دبیر */
  sheet?: import('./smartParse').SheetMeta;
  error?: 'cancel' | 'empty' | 'read' | 'unsupported' | 'pdf-unsupported' | 'timeout';
};

const WEB_ACCEPT = '.xlsx,.xls,.csv,.txt,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain';

/**
 * انتخاب فایل اکسل از حافظهٔ دستگاه و خواندن اطلاعات دانش‌آموزان.
 * روی اندروید/iOS پنجرهٔ سیستم اجازهٔ دسترسی به فایل را از کاربر می‌گیرد (SAF/Files)،
 * روی وب از input فایل استفاده می‌شود.
 */
export async function pickStudentsFile(): Promise<PickResult> {
  // ---------- وب ----------
  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') return { students: [], grid: [], error: 'unsupported' };
    return new Promise<PickResult>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = WEB_ACCEPT;
      input.style.display = 'none';
      document.body.appendChild(input);
      let settled = false;
      const finish = (r: PickResult) => {
        if (settled) return;
        settled = true;
        try { input.remove(); } catch {}
        resolve(r);
      };
      input.onchange = () => {
        const f = input.files && input.files[0];
        if (!f) return finish({ students: [], grid: [], error: 'cancel' });
        const reader = new FileReader();
        reader.onerror = () => finish({ students: [], grid: [], error: 'read' });
        reader.onload = () => {
          try {
            const buf = reader.result as ArrayBuffer;
            const bytes = new Uint8Array(buf);
            const kind = detectStudentsFileKind(f.name, f.type, bytes);
            if (kind === 'pdf') {
              withTimeout(extractPdfRows(bytes), READ_TIMEOUT_MS, 'read-timeout')
                .then((rows) => {
                  const { students, sheet } = analyzeGrid(rows);
                  finish({ students, grid: rows, sheet, fileName: f.name, error: students.length ? undefined : 'empty' });
                })
                .catch((e: any) => finish({ students: [], grid: [], error: String(e?.message) === 'read-timeout' ? 'timeout' : 'pdf-unsupported' }));
              return;
            }
            if (kind === 'text') {
              const grid = csvTextToGrid(new TextDecoder('utf-8').decode(new Uint8Array(buf)));
              const { students, sheet } = analyzeGrid(grid);
              finish({ students, grid, sheet, fileName: f.name, error: students.length ? undefined : 'empty' });
              return;
            }
            const sheetBytes = new Uint8Array(buf);
            if (fileSignature(sheetBytes) === 'unknown') { finish({ students: [], grid: [], fileName: f.name, error: 'read' }); return; }
            workbookToGrid(sheetBytes, 'array')
              .then((grid) => {
                const { students, sheet } = analyzeGrid(grid);
                finish({ students, grid, sheet, fileName: f.name, error: students.length ? undefined : 'empty' });
              })
              .catch(() => finish({ students: [], grid: [], error: 'read' }));
            return;
          } catch {
            finish({ students: [], grid: [], error: 'read' });
          }
        };
        reader.readAsArrayBuffer(f);
      };
      input.click();
    });
  }

  // ---------- اندروید / iOS ----------
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv',
        'text/comma-separated-values',
        'text/plain',
        'application/pdf',
        '*/*',
      ],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets?.length) return { students: [], grid: [], error: 'cancel' };
    const uri = res.assets[0].uri;
    const name = res.assets[0].name || '';
    const mime = res.assets[0].mimeType || '';
    // متنی‌ها را می‌توان مستقیم خواند؛ نام/MIME گاهی از پنجرهٔ فایل نمی‌آید، پس
    // پیش از تصمیم‌گیری محتوای بایت‌ها هم بررسی می‌شود.
    if (isTextFile(name, mime) && !/\.pdf$/i.test(name) && mime !== 'application/pdf') {
      const text = await FileSystem.readAsStringAsync(uri, { encoding: 'utf8' as any });
      if (!text.startsWith('%PDF')) {
        const grid = csvTextToGrid(text);
        const { students, sheet } = analyzeGrid(grid);
        return { students, grid, sheet, fileName: name, error: students.length ? undefined : 'empty' };
      }
    }
    const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
    const bytes = base64ToBytes(base64);
    const kind = detectStudentsFileKind(name, mime, bytes);
    if (kind === 'pdf') {
      try {
        const rows = await withTimeout(extractPdfRows(bytes), READ_TIMEOUT_MS, 'read-timeout');
        const { students, sheet } = analyzeGrid(rows);
        return { students, grid: rows, sheet, fileName: name, error: students.length ? undefined : 'empty' };
      } catch (e: any) {
        const msg = String(e?.message || e || '');
        const code = msg === 'read-timeout' ? 'timeout' : msg.includes('pdf-unsupported') ? 'pdf-unsupported' : 'unsupported';
        return { students: [], grid: [], fileName: name, error: code };
      }
    }
    if (kind === 'text') {
      const text = csvTextToGrid(new TextDecoder('utf-8').decode(bytes));
      const { students, sheet } = analyzeGrid(text);
      return { students, grid: text, sheet, fileName: name, error: students.length ? undefined : 'empty' };
    }
    if (fileSignature(bytes) === 'unknown') return { students: [], grid: [], fileName: name, error: 'read' };
    const grid = await workbookToGrid(base64, 'base64');
    const { students, sheet } = analyzeGrid(grid);
    return { students, grid, sheet, fileName: name, error: students.length ? undefined : 'empty' };
  } catch {
    return { students: [], grid: [], error: 'read' };
  }
}

/** انتخاب فایل روی همهٔ سکوها ممکن است */
export const canPickFile = true;

/** سازگاری با کدهای قبلی: خواندن متن فایل (csv/txt) */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.txt,text/csv,text/plain';
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (!f) { resolve(null); return; }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve(null);
      reader.readAsText(f, 'utf-8');
    };
    input.click();
  });
}
