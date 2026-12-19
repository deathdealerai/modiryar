/**
 * مدیریار — «کاهش حرکت» (Reduced Motion).
 *
 * سیاست برنامه: همیشه خودکار.
 * یعنی هیچ کلیدی در تنظیمات نیست و حرکت دقیقاً همان چیزی است که کاربر در
 * تنظیمات سیستم‌عامل انتخاب کرده:
 *   • وب: `prefers-reduced-motion`
 *   • اندروید/iOS: «حذف انیمیشن» در بخش دسترس‌پذیری
 *
 * ماژول بدون وابستگی به تم/رابط است تا هم در کامپوننت‌ها و هم در لایهٔ
 * ذخیره‌سازی قابل استفاده باشد. خواندنِ همگام (getReduceMotion) برای داخل
 * useEffectها لازم است؛ useReduceMotion برای رندر است.
 */
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** تنظیم سیستم‌عامل (در وب: prefers-reduced-motion) */
let reduce = false;
let started = false;

const subs = new Set<() => void>();

function set(next: boolean) {
  if (next === reduce) return;
  reduce = next;
  subs.forEach((fn) => fn());
}

/** آیا همین حالا باید حرکت را خاموش کرد؟ (خواندن همگام، برای useEffect) */
export function getReduceMotion(): boolean {
  return reduce;
}

export function subscribeReduceMotion(fn: () => void) {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

/** قلاب رندر: با تغییر تنظیم سیستم، کامپوننت دوباره رندر می‌شود */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(subscribeReduceMotion, getReduceMotion, getReduceMotion);
}

/**
 * یک‌بار در شروع برنامه صدا زده می‌شود: وصل‌شدن به تنظیم سیستم و
 * دنبال‌کردن تغییرهای زندهٔ آن. تکرارِ فراخوانی بی‌خطر است.
 */
export function initReduceMotion() {
  if (started) return;
  started = true;

  if (Platform.OS === 'web') {
    try {
      const mq = (globalThis as any).matchMedia?.('(prefers-reduced-motion: reduce)');
      if (mq) {
        set(!!mq.matches);
        const onChange = (e: any) => set(!!e.matches);
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if (mq.addListener) mq.addListener(onChange);
      }
    } catch {
      /* محیط بدون matchMedia (تست/SSR) */
    }
  } else {
    // اندروید/iOS: تنظیم «حذف انیمیشن» در دسترس‌پذیری
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => set(!!v))
      .catch(() => undefined);
    AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => set(!!v));
  }
}
