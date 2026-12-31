/**
 * مدیریار — خروجی PDF واقعی روی دستگاه (اندروید/iOS)
 *
 * خواستهٔ کاربر: «اول PDF در حافظهٔ دستگاه ذخیره شود، بعد چاپ شود» — نه فقط
 * متن آمادهٔ اشتراک. مسیر کار:
 *   ۱) HTML چاپی ساخته می‌شود (`lib/reportHtml.ts`)
 *   ۲) `expo-print` آن را به PDF تبدیل می‌کند (فایل موقت در cache)
 *   ۳) فایل به حافظهٔ دائمی برنامه کپی می‌شود: «اسناد/مدیریار/گزارش‌ها»
 *   ۴) بسته به دکمه: ذخیره در پوشهٔ دلخواه کاربر (SAF) / اشتراک‌گذاری / چاپ
 *
 * همه‌چیز آفلاین است؛ هیچ سرور یا فونت اینترنتی لازم نیست.
 */
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { reportHtml, safeFileName, type PdfDoc } from './reportHtml';

export type PdfExportMode = 'save' | 'share' | 'print';
export type PdfExportResult = 'saved' | 'shared' | 'printed' | 'failed';

/** پوشهٔ دائمی گزارش‌ها در حافظهٔ داخلی برنامه */
export const REPORTS_DIR = `${FileSystem.documentDirectory || ''}reports/`;

async function ensureDir(): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(REPORTS_DIR);
    if (!info.exists) await FileSystem.makeDirectoryAsync(REPORTS_DIR, { intermediates: true });
  } catch {
    /* اگر نسخهٔ فایل‌سیستم قدیمی بود، فایل موقت مبنای کار می‌شود */
  }
}

/** ذخیره در حافظهٔ دائمی برنامه (همیشه انجام می‌شود تا نسخه‌ای از سند بماند) */
async function persist(uri: string, fileName: string): Promise<string> {
  try {
    await ensureDir();
    const target = `${REPORTS_DIR}${fileName}`;
    await FileSystem.deleteAsync(target, { idempotent: true });
    await FileSystem.copyAsync({ from: uri, to: target });
    return target;
  } catch {
    return uri;
  }
}

/** انتخاب پوشه توسط کاربر و نوشتن فایل در آن (اندروید: SAF) */
async function saveToUserFolder(uri: string, fileName: string): Promise<PdfExportResult> {
  const SAF = (FileSystem as any).StorageAccessFramework;
  if (Platform.OS === 'android' && SAF) {
    try {
      const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
      const perm = await SAF.requestDirectoryPermissionsAsync();
      if (perm?.granted && perm.directoryUri) {
        const target = await SAF.createFileAsync(perm.directoryUri, fileName, 'application/pdf');
        await FileSystem.writeAsStringAsync(target, b64, { encoding: 'base64' });
        return 'saved';
      }
    } catch {
      /* اجازه نداد → منوی اشتراک باز می‌شود که «ذخیره» هم دارد */
    }
  }
  // iOS و اندروید بدون اجازه: منوی اشتراک با گزینهٔ «Save to Files»
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: 'ذخیرهٔ PDF در دستگاه',
    });
    return 'saved';
  }
  return 'failed';
}

/**
 * ساخت و تحویل PDF.
 * @param doc سند (عنوان، شناسنامه، بخش‌ها)
 * @param baseName نام فایل بدون پسوند (کاراکترهای غیرمجاز خودکار حذف می‌شوند)
 * @param mode ذخیره / اشتراک / چاپ
 */
export async function exportPdfDoc(
  doc: PdfDoc,
  baseName: string,
  mode: PdfExportMode = 'save',
  opts: { font?: string; brand?: string } = {},
): Promise<PdfExportResult> {
  try {
    const html = reportHtml(doc, opts);
    const fileName = safeFileName(baseName);
    const { uri } = await Print.printToFileAsync({ html });
    const kept = await persist(uri, fileName);

    if (mode === 'print') {
      try {
        await Print.printAsync({ uri: kept });
        return 'printed';
      } catch {
        return 'failed';
      }
    }
    if (mode === 'share') {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(kept, {
          mimeType: 'application/pdf',
          UTI: 'com.adobe.pdf',
          dialogTitle: 'اشتراک‌گذاری PDF',
        });
        return 'shared';
      }
      return 'saved';
    }
    return await saveToUserFolder(kept, fileName);
  } catch {
    return 'failed';
  }
}

/** مسیر فایل‌های ذخیره‌شده (برای نمایش در تنظیمات/پشتیبان) */
export function reportsFolder(): string {
  return REPORTS_DIR;
}

/** فهرست PDFهای ذخیره‌شده در حافظهٔ برنامه */
export async function listSavedReports(): Promise<{ name: string; uri: string; size: number }[]> {
  try {
    await ensureDir();
    const names = await FileSystem.readDirectoryAsync(REPORTS_DIR);
    const out: { name: string; uri: string; size: number }[] = [];
    for (const name of names.filter((n) => n.toLowerCase().endsWith('.pdf')).sort().reverse()) {
      const uri = `${REPORTS_DIR}${name}`;
      const info = await FileSystem.getInfoAsync(uri);
      out.push({ name, uri, size: info.exists ? Number((info as any).size || 0) : 0 });
    }
    return out;
  } catch {
    return [];
  }
}
