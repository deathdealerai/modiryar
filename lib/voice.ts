import { Platform } from 'react-native';
import { VOICE_LANG, normalizeFa, nameMatch, findCandidates, pickTranscript, isSilentError, PART_LABEL } from './domain/voiceMatch';
import { VOICE_ATTEMPTS, shouldRetryWithNetwork, modeHintFa } from './domain/voiceOffline';
import type { VoiceAttemptMode } from './domain/voiceOffline';
import type { MatchPart, NameMatch, Candidate } from './domain/voiceMatch';

export { VOICE_LANG, normalizeFa, matchScore, nameMatch, findCandidates, pickTranscript, isSilentError, PART_LABEL } from './domain/voiceMatch';
export { modeHintFa } from './domain/voiceOffline';
export type { MatchPart, NameMatch, Candidate } from './domain/voiceMatch';


export type VoiceHandle = { stop: () => void };

function nativeModule(): any {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('expo-speech-recognition');
    return mod?.ExpoSpeechRecognitionModule ?? null;
  } catch {
    return null;
  }
}

function webSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function isVoiceSupported(): boolean {
  if (Platform.OS === 'web') return webSupported();
  const M = nativeModule();
  if (!M) return false;
  try {
    if (typeof M.isRecognitionAvailable === 'function' && !M.isRecognitionAvailable()) return false;
  } catch {
    /* اگر این متد در نسخهٔ نصب‌شده نبود، خوش‌بین می‌مانیم */
  }
  return true;
}

/**
 * شروع تشخیص گفتار فارسی.
 * - وب: Web Speech API مرورگر
 * - نیتیو (اندروید/iOS): `expo-speech-recognition` (تشخیص سیستم، ترجیحاً روی دستگاه)
 */
export function startVoice(
  onResult: (text: string) => void,
  onEnd: () => void,
  onError: (msg: string) => void,
  opts: { hints?: string[]; onStarted?: () => void; onMode?: (mode: VoiceAttemptMode) => void } = {},
): VoiceHandle | null {
  if (Platform.OS !== 'web') return startNativeVoice(onResult, onEnd, onError, opts);
  if (!webSupported()) return null;
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const rec = new SR();
  rec.lang = 'fa-IR';
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 3;
  let finalText = '';
  rec.onresult = (e: any) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
    }
    onResult((finalText + ' ' + interim).trim());
  };
  rec.onstart = () => opts.onStarted?.();
  rec.onerror = (e: any) => {
    const code = e?.error || 'error';
    onError(code === 'network' && typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : code);
  };
  rec.onend = () => onEnd();
  try { rec.start(); } catch (e: any) { onError(e?.name === 'NotAllowedError' ? 'not-allowed' : 'start-failed'); return null; }
  return { stop: () => { try { rec.stop(); } catch {} } };
}


// ------------------------------------------------------------------ native
/**
 * تشخیص بومی با راهبرد «اول آفلاین» (۱٫۳٫۱۱):
 *   ۱) تلاش با `requiresOnDeviceRecognition: true` — بدون اینترنت کار می‌کند اگر
 *      بستهٔ زبان فارسی روی گوشی نصب باشد.
 *   ۲) اگر خطای «زبان پشتیبانی نمی‌شود / سرویس محلی نیست» آمد، یک بار با اجازهٔ
 *      شبکه (`false`) دوباره تلاش می‌شود.
 * اگر هر دو ناکام ماندند، پیام روشن + جستجوی دستی (که همیشه در صفحه هست).
 */
function startNativeVoice(
  onResult: (text: string) => void,
  onEnd: () => void,
  onError: (msg: string) => void,
  opts: { hints?: string[]; onStarted?: () => void; onMode?: (mode: VoiceAttemptMode) => void } = {},
): VoiceHandle | null {
  const M = nativeModule();
  if (!M) {
    onError('native-module-missing');
    return null;
  }

  let done = false;
  let attempt = 0;
  let mode: VoiceAttemptMode = VOICE_ATTEMPTS[0];
  let cancelled = false;
  const subs: { remove: () => void }[] = [];
  const cleanup = () => {
    subs.forEach((s) => { try { s.remove(); } catch {} });
    subs.length = 0;
  };
  const finish = () => {
    if (done) return;
    done = true;
    cleanup();
    onEnd();
  };

  const runAttempt = async () => {
    if (done || cancelled) return;
    cleanup();
    mode = VOICE_ATTEMPTS[attempt];
    try { opts.onMode?.(mode); } catch {}
    subs.push(M.addListener('start', () => { if (!cancelled) opts.onStarted?.(); }));
    subs.push(M.addListener('result', (e: any) => {
      const text = pickTranscript(e?.results);
      if (text && !cancelled) onResult(text);
    }));
    subs.push(M.addListener('error', (e: any) => {
      const code = String(e?.error || e?.message || 'error');
      if (isSilentError(code)) { finish(); return; }
      // خطای «روی دستگاه نشد» ⇒ یک بار تلاش با شبکه، بدون مزاحمت کاربر
      if (shouldRetryWithNetwork(code, mode) && attempt + 1 < VOICE_ATTEMPTS.length) {
        attempt += 1;
        void runAttempt().catch(() => { onError('start-failed'); finish(); });
        return;
      }
      onError(code);
      finish();
    }));
    subs.push(M.addListener('end', () => finish()));

    const hints = (opts.hints || []).filter(Boolean).slice(0, 300);
    M.start({
      lang: VOICE_LANG,
      interimResults: true,
      continuous: false,
      maxAlternatives: 3,
      requiresOnDeviceRecognition: mode === 'on-device',
      addsPunctuation: false,
      ...(hints.length ? { contextualStrings: hints } : {}),
    });
  };

  (async () => {
    try {
      const perm = await M.requestPermissionsAsync();
      if (done || cancelled) return;
      if (!perm?.granted) {
        onError(perm?.restricted ? 'restricted' : 'permission-denied');
        finish();
        return;
      }
      if (Platform.OS === 'android' && typeof M.getSpeechRecognitionServices === 'function') {
        const services = M.getSpeechRecognitionServices();
        if (!services || services.length === 0) {
          onError('service-not-installed');
          finish();
          return;
        }
      }
      await runAttempt();
    } catch (err: any) {
      onError(String(err?.message || 'start-failed'));
      finish();
    }
  })();

  return {
    stop: () => {
      cancelled = true;
      try { M.stop(); } catch {}
      // اگر رویداد end نیامد، خودمان تمام می‌کنیم
      setTimeout(() => finish(), 1200);
    },
  };
}

/** پیام خطای خوانا برای کاربر */
export function voiceErrorFa(code: string): string {
  const map: Record<string, string> = {
    'permission-denied': 'اجازهٔ میکروفن داده نشد. در تنظیمات برنامه اجازهٔ میکروفن را روشن کنید.',
    restricted: 'دسترسی میکروفن/تشخیص گفتار توسط دستگاه محدود شده است (کنترل والدین یا تنظیمات).',
    'service-not-installed': 'سرویس تشخیص گفتار گوگل روی گوشی نصب نیست. از Play Store «Speech Recognition & Synthesis» را نصب کنید.',
    'language-not-supported': 'زبان فارسی (fa-IR) در سرویس تشخیص گفتار گوشی نصب نیست. در تنظیمات Google، بستهٔ زبان فارسی را دانلود کنید.',
    'service-not-allowed': 'سرویس تشخیص گفتار در دسترس نیست.',
    'audio-capture': 'میکروفن در دسترس نیست (شاید برنامهٔ دیگری از آن استفاده می‌کند).',
    'not-allowed': 'اجازهٔ میکروفن داده نشد. مجوز میکروفن این سایت را بررسی کنید یا نام را تایپ کنید.',
    offline: 'مرورگر آفلاین است. می‌توانید نام را تایپ کنید.',
    network: 'ارتباط با سرویس گفتار برقرار نشد. دوباره تلاش کنید یا نام را تایپ کنید.',
    'start-failed': 'شروع تشخیص گفتار ناموفق بود. دوباره تلاش کنید.',
    'no-speech': 'چیزی شنیده نشد؛ نام دانش‌آموز را کمی نزدیک‌تر و شفاف‌تر بگویید.',
    'speech-timeout': 'زمان انتظار سرویس گفتار تمام شد. دوباره تلاش کنید یا نام را تایپ کنید.',
    busy: 'سرویس تشخیص گفتار مشغول است؛ چند لحظه بعد دوباره تلاش کنید.',
    'native-module-missing': 'ماژول تشخیص گفتار نصب نیست؛ نسخهٔ اپ را دوباره نصب کنید.',
  };
  return map[code] || 'تشخیص گفتار با خطا مواجه شد. می‌توانید نام را تایپ کنید.';
}
