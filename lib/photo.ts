import { Platform } from 'react-native';

/**
 * گرفتن عکس (دوربین) یا انتخاب از گالری و برگرداندن آن به‌صورت data-URI کم‌حجم.
 *
 * چرا کم‌حجم؟ داده‌ها در AsyncStorage/localStorage ذخیره می‌شوند و عکس خام دوربین
 * (چند مگابایت) فوراً حافظه را پر می‌کند. پس هر عکس تا حداکثر ۹۰۰ پیکسل و
 * کیفیت ۰٫۶ فشرده می‌شود (معمولاً ۴۰ تا ۹۰ کیلوبایت).
 */

export type PhotoSource = 'camera' | 'library';

const MAX_SIDE = 900;
const QUALITY = 0.6;

// ------------------------------------------------------------------ web
function compressOnWeb(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(String(reader.result)); return; }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', QUALITY));
        } catch {
          resolve(String(reader.result));
        }
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function pickOnWeb(source: PhotoSource): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = async () => {
      const f = input.files && input.files[0];
      document.body.removeChild(input);
      if (!f) { resolve(null); return; }
      resolve(await compressOnWeb(f));
    };
    input.click();
  });
}

// ------------------------------------------------------------------ native
async function pickOnNative(source: PhotoSource): Promise<string | null> {
  try {
    const ImagePicker = require('expo-image-picker');
    const ImageManipulator = require('expo-image-manipulator');

    let res: any;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return null;
      res = await ImagePicker.launchCameraAsync({ quality: 1, allowsEditing: false });
    } else {
      res = await ImagePicker.launchImageLibraryAsync({ quality: 1, allowsEditing: false, mediaTypes: ['images'] });
    }
    if (res.canceled || !res.assets?.length) return null;
    const asset = res.assets[0];

    const bigger = Math.max(asset.width || 0, asset.height || 0);
    const ctx = ImageManipulator.ImageManipulator
      ? ImageManipulator.ImageManipulator.manipulate(asset.uri)
      : null;

    // مسیر جدید (SDK 52+) — در صورت نبود، فایل را همان‌طور با کیفیت پایین ذخیره می‌کنیم
    if (ctx) {
      if (bigger > MAX_SIDE) ctx.resize({ width: MAX_SIDE });
      const image = await ctx.renderAsync();
      const out = await image.saveAsync({ compress: QUALITY, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      return out.base64 ? `data:image/jpeg;base64,${out.base64}` : null;
    }
    const legacy = await ImageManipulator.manipulateAsync(
      asset.uri,
      bigger > MAX_SIDE ? [{ resize: { width: MAX_SIDE } }] : [],
      { compress: QUALITY, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    return legacy.base64 ? `data:image/jpeg;base64,${legacy.base64}` : null;
  } catch {
    return null;
  }
}

export function pickPhoto(source: PhotoSource = 'camera'): Promise<string | null> {
  return Platform.OS === 'web' ? pickOnWeb(source) : pickOnNative(source);
}

/**
 * ذخیرهٔ تصویر فاکتور روی دستگاه:
 * - نیتیو (نسخهٔ نصبی): ابتدا در حافظهٔ موقت نوشته می‌شود و سپس با
 *   `MediaLibrary.saveToLibraryAsync` در **گالری** دستگاه ذخیره می‌شود.
 * - وب: دانلود مستقیم در پوشهٔ «دانلودها».
 */
export async function savePhotoToDevice(dataUri: string, fileName = `modiryar-receipt-${Date.now()}.jpg`): Promise<{ ok: boolean; where: string }> {
  if (!dataUri) return { ok: false, where: '' };

  if (Platform.OS === 'web') {
    try {
      const a = document.createElement('a');
      a.href = dataUri;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return { ok: true, where: 'پوشهٔ دانلودها (Downloads)' };
    } catch {
      return { ok: false, where: '' };
    }
  }

  try {
    const MediaLibrary = require('expo-media-library');
    const FS = require('expo-file-system/legacy');

    const perm = await MediaLibrary.requestPermissionsAsync(true); // writeOnly
    if (!perm.granted) return { ok: false, where: 'اجازهٔ ذخیره در گالری داده نشد' };

    const base64 = String(dataUri).split(',')[1] || '';
    const path = `${FS.cacheDirectory}${fileName}`;
    await FS.writeAsStringAsync(path, base64, { encoding: FS.EncodingType.Base64 });

    try {
      await MediaLibrary.saveToLibraryAsync(path);
      return { ok: true, where: 'گالری دستگاه' };
    } catch {
      // اگر گالری در دسترس نبود، در پوشهٔ اسناد اپ ذخیره می‌شود
      const docPath = `${FS.documentDirectory}receipts/`;
      await FS.makeDirectoryAsync(docPath, { intermediates: true }).catch(() => {});
      await FS.copyAsync({ from: path, to: `${docPath}${fileName}` }).catch(() => {});
      return { ok: true, where: 'پوشهٔ اسناد برنامه (Files/modiryar)' };
    }
  } catch {
    return { ok: false, where: '' };
  }
}

/** حجم تقریبی data-URI به کیلوبایت */
export function dataUriKB(uri?: string): number {
  if (!uri) return 0;
  return Math.round((uri.length * 3) / 4 / 1024);
}
