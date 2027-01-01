/**
 * راهبرد «اول آفلاین» برای تشخیص گفتار — منطق خالص و قابل آزمون.
 *
 * چرا: سرویس تشخیص گفتار اندروید/iOS می‌تواند **روی دستگاه** اجرا شود (بدون
 * اینترنت) اگر بستهٔ زبان روی گوشی نصب باشد. تا نسخهٔ ۱٫۳٫۱۰ ما همیشه
 * `requiresOnDeviceRecognition: false` می‌دادیم، یعنی «شبکه هم مجاز است» و
 * گوشی می‌توانست سراغ سرور برود. از ۱٫۳٫۱۱ اول روی دستگاه تلاش می‌شود و فقط
 * اگر نتوانست (بستهٔ زبان نبود و…)، یک بار با اجازهٔ شبکه دوباره تلاش می‌شود.
 *
 * این فایل عمداً هیچ وابستگی بومی ندارد تا در Node هم آزمون شود.
 */

export type VoiceAttemptMode = 'on-device' | 'network';

/** ترتیب تلاش‌ها: اول دستگاه (آفلاین)، بعد شبکه */
export const VOICE_ATTEMPTS: VoiceAttemptMode[] = ['on-device', 'network'];

/**
 * کدهایی که یعنی «روی دستگاه نشد، ولی با شبکه شاید بشود».
 * این‌ها خطای کاربر نیستند؛ باید بی‌صدا به تلاش دوم برویم.
 */
const FALLBACK_CODES = new Set([
  'language-not-supported', // بستهٔ زبان فارسیِ آفلاین روی گوشی نیست
  'service-not-allowed',
  'on-device-unavailable',
  'on-device-model-missing',
  'no-on-device-recognition',
  'client', // خطای عمومی سرویس محلی
  'network',
  'not-supported',
]);

/** آیا پس از این خطا باید با اجازهٔ شبکه دوباره تلاش کنیم؟ */
export function shouldRetryWithNetwork(code: string, mode: VoiceAttemptMode): boolean {
  if (mode !== 'on-device') return false;
  const c = String(code || '').trim().toLowerCase();
  return FALLBACK_CODES.has(c);
}

/**
 * پیام کاربر برای هر حالت — «چیزی شنیده نشد» و «توقف کاربر» خطا نیستند.
 * @param silenced آیا کد از نوع «سکوت/توقف» است؟ (در voiceMatch: isSilentError)
 */
export function modeHintFa(mode: VoiceAttemptMode): string {
  return mode === 'on-device'
    ? 'تشخیص روی دستگاه (بدون اینترنت)'
    : 'تشخیص با سرویس آنلاین';
}

/** پیام خطای آخرین تلاش، وقتی هر دو حالت ناکام ماندند */
export function lastAttemptErrorFa(onDeviceTried: boolean): string {
  return onDeviceTried
    ? 'تشخیص گفتار روی این گوشی و با اینترنت هم انجام نشد. می‌توانید نام را دستی جست‌وجو کنید.'
    : 'تشخیص گفتار در دسترس نیست. می‌توانید نام را دستی جست‌وجو کنید.';
}
