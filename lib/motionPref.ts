/**
 * مدیریار — ترجیح «کاهش حرکت» (Reduced Motion).
 *
 * قاعدهٔ دسترس‌پذیری: کاربر باید بتواند انیمیشن‌ها را کم کند و برنامه هم باید
 * تنظیم سیستم را دنبال کند. سه حالت:
 *   - «خودکار» (پیش‌فرض): همان چیزی که در تنظیمات گوشی/سیستم‌عامل انتخاب شده.
 *   - «روشن»: همهٔ حرکت‌ها خاموش می‌شوند (تغییرها بی‌درنگ نشان داده می‌شوند).
 *   - «خاموش»: انیمیشن‌ها مثل همیشه اجرا می‌شوند.
 *
 * ماژول عمداً بدون وابستگی به تم/رابط است تا هم در کامپوننت‌ها و هم در لایهٔ
 * ذخیره‌سازی قابل استفاده باشد. خواندنِ همگام (getReduceMotion) برای داخل
 * useEffectها لازم است؛ useReduceMotion برای رندر است.
 */
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { loadJSON, saveJSON } from './storage';

export type ReduceMotionMode = 'auto' | 'on' | 'off';

const KEY = 'modiryar.reduceMotion.v1';

let mode: ReduceMotionMode = 'auto';
/** تنظیم سیستم‌عامل (در وب: prefers-reduced-motion) */
let systemWants = false;
/** نتیجهٔ نهایی: آیا حرکت باید خاموش باشد؟ */
let reduce = false;
let started = false;

const subs = new Set<() => void>();

function recompute() {
  const next = mode === 'on' ? true : mode === 'off' ? false : systemWants;
  if (next === reduce) return;
  reduce = next;
  subs.forEach((fn) => fn());
}

/** آیا همین حالا باید حرکت را خاموش کرد؟ (خواندن همگام، برای useEffect) */
export function getReduceMotion(): boolean {
  return reduce;
}

export function getReduceMotionMode(): ReduceMotionMode {
  return mode;
}

/** تغییر حالت توسط کاربر — ذخیره می‌شود و بلافاصله اعمال می‌گردد */
export function setReduceMotionMode(next: ReduceMotionMode) {
  mode = next;
  void saveJSON(KEY, next);
  recompute();
}

export function subscribeReduceMotion(fn: () => void) {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

/** قلاب رندر: با تغییر ترجیح، کامپوننت دوباره رندر می‌شود */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(subscribeReduceMotion, getReduceMotion, getReduceMotion);
}

/**
 * یک‌بار در شروع برنامه صدا زده می‌شود: خواندن ترجیح ذخیره‌شده و
 * اتصال به تنظیم سیستم. تکرارِ فراخوانی بی‌خطر است.
 */
export function initReduceMotion() {
  if (started) return;
  started = true;

  // خواندن ناهمگام است؛ تا رسیدن پاسخ، «خودکار» معتبر است
  loadJSON<ReduceMotionMode>(KEY, 'auto')
    .then((stored) => {
      if (stored === 'auto' || stored === 'on' || stored === 'off') {
        mode = stored;
        recompute();
      }
    })
    .catch(() => undefined);

  if (Platform.OS === 'web') {
    try {
      const mq = (globalThis as any).matchMedia?.('(prefers-reduced-motion: reduce)');
      if (mq) {
        systemWants = !!mq.matches;
        const onChange = (e: any) => {
          systemWants = !!e.matches;
          recompute();
        };
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if (mq.addListener) mq.addListener(onChange);
      }
    } catch {
      /* محیط بدون matchMedia (تست/SSR) */
    }
  } else {
    // اندروید/iOS: تنظیم «حذف انیمیشن» در دسترس‌پذیری
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => {
        systemWants = !!v;
        recompute();
      })
      .catch(() => undefined);
    AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => {
      systemWants = !!v;
      recompute();
    });
  }

  recompute();
}
