/**
 * خروجی گزارش هفتگی — نسخهٔ بومی (اندروید/iOS)
 * PDF با expo-print (HTML چاپی) و تصویر PNG با react-native-view-shot
 * از نمای پوستر گرفته می‌شود؛ هر دو قابل ذخیره یا اشتراک‌گذاری‌اند.
 */
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';
import { captureRef } from 'react-native-view-shot';
import { weeklyReportHtml, WeeklyReport } from './weeklyReport';

export type ExportResult = 'shared' | 'saved' | 'printed' | 'failed';
export type ExportMode = 'save' | 'share';

const shareFile = async (uri: string, mimeType: string, UTI: string, dialogTitle: string): Promise<ExportResult> => {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle });
    return 'shared';
  }
  return 'saved';
};

const saveFile = async (uri: string, fileName: string, mimeType: string, UTI: string): Promise<ExportResult> => {
  const SAF = (FileSystem as any).StorageAccessFramework;
  if (Platform.OS === 'android' && SAF) {
    try {
      const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
      const perm = await SAF.requestDirectoryPermissionsAsync();
      if (perm?.granted && perm.directoryUri) {
        const target = await SAF.createFileAsync(perm.directoryUri, fileName, mimeType);
        await FileSystem.writeAsStringAsync(target, b64, { encoding: 'base64' });
        return 'saved';
      }
    } catch {
      // در صورت ندادن اجازه، منوی اشتراک با گزینهٔ ذخیره باز می‌شود
    }
  }
  return shareFile(uri, mimeType, UTI, 'ذخیره در دستگاه (فایل‌ها / دانلودها)');
};

export async function exportWeeklyPdf(r: WeeklyReport, mode: ExportMode = 'share'): Promise<ExportResult> {
  try {
    const { uri } = await Print.printToFileAsync({ html: weeklyReportHtml(r) });
    if (mode === 'save') return await saveFile(uri, 'modiryar-gozaresh-haftegi.pdf', 'application/pdf', 'com.adobe.pdf');
    return await shareFile(uri, 'application/pdf', 'com.adobe.pdf', 'اشتراک‌گذاری گزارش هفتگی (PDF)');
  } catch {
    return 'failed';
  }
}

export async function exportWeeklyPng(_r: WeeklyReport, fileName: string, ref?: any, mode: ExportMode = 'share'): Promise<ExportResult> {
  try {
    if (!ref) return 'failed';
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
    const name = fileName.toLowerCase().endsWith('.png') ? fileName : `${fileName}.png`;
    if (mode === 'save') return await saveFile(uri, name, 'image/png', 'public.png');
    return await shareFile(uri, 'image/png', 'public.png', 'اشتراک‌گذاری تصویر گزارش هفتگی');
  } catch {
    return 'failed';
  }
}
