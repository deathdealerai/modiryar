import { Platform } from 'react-native';

/**
 * تبدیل فایل صوتی ضبط‌شده به data-URI تا در حافظهٔ برنامه ماندگار بماند.
 * وب: blob → FileReader · بومی: خواندن فایل با expo-file-system (legacy)
 */
export async function audioToDataUri(uri: string): Promise<string> {
  if (!uri) throw new Error('empty');
  if (uri.startsWith('data:')) return uri;

  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('read-failed'));
      fr.readAsDataURL(blob);
    });
  }

  const FS: any = await import('expo-file-system/legacy');
  const b64: string = await FS.readAsStringAsync(uri, { encoding: 'base64' });
  const ext = uri.split('.').pop() || 'm4a';
  const mime = ext === '3gp' ? 'audio/3gpp' : ext === 'wav' ? 'audio/wav' : 'audio/mp4';
  return `data:${mime};base64,${b64}`;
}

/** «۱:۰۵» از ثانیه */
export function clockLabel(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
