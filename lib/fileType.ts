/**
 * تشخیص نوع فایل از روی «خودِ بایت‌ها» — نه فقط نام و MIME.
 *
 * چرا لازم شد (۱٫۳٫۱۰): پنجرهٔ فایل اندروید برای فایلی که از تلگرام/دانلودها
 * می‌آید گاهی نام یا MIME درست نمی‌دهد (نام خالی یا `application/octet-stream`).
 * در آن حالت PDF به مسیر اکسل می‌رفت، «امضای فایل» ناشناخته می‌شد و کاربر پیام
 * «فایل خوانده نشد» می‌گرفت — در حالی که فایل کاملاً سالم بود.
 */

export type StudentsFileKind = 'pdf' | 'xlsx' | 'xls' | 'text' | 'unknown';

/** آیا بایت‌ها یک PDF هستند؟ امضای `%PDF` در ۱KB اول جست‌وجو می‌شود. */
export function isPdfBytes(bytes: Uint8Array | null | undefined): boolean {
  if (!bytes || bytes.length < 5) return false;
  const limit = Math.min(bytes.length - 4, 1024);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46) return true; // %PDF
  }
  return false;
}

/** امضای فایل‌های اکسل: xlsx (zip) و xls (OLE) */
export function sheetSignature(bytes: Uint8Array | null | undefined): 'zip' | 'ole' | 'unknown' {
  if (!bytes || bytes.length < 4) return 'unknown';
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return 'zip';
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return 'ole';
  return 'unknown';
}

const isTextName = (name: string, mime?: string): boolean =>
  /\.(csv|tsv|txt)$/i.test(name || '') || /^text\//.test(mime || '') || /^text\//i.test(mime || '');

/**
 * نوع فایل را تشخیص می‌دهد. ترتیب اولویت:
 *   ۱) محتوای بایت‌ها (قابل‌اعتمادترین)
 *   ۲) پسوند نام
 *   ۳) MIME
 */
export function detectStudentsFileKind(
  name: string,
  mime: string | undefined,
  bytes: Uint8Array | null | undefined,
): StudentsFileKind {
  if (isPdfBytes(bytes)) return 'pdf';
  if (/\.pdf$/i.test(name || '') || (mime || '') === 'application/pdf') return 'pdf';
  if (isTextName(name, mime)) return 'text';
  const sig = sheetSignature(bytes);
  if (sig === 'zip') return 'xlsx';
  if (sig === 'ole') return 'xls';
  return 'unknown';
}
