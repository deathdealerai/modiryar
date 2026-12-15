/**
 * مدیریار — «یادآور روزانه»
 *
 * چرا؟ اپ مدرسه اگر یادآور نداشته باشد، بعد از دو هفته فراموش می‌شود.
 * این ماژول تنظیم یادآور را نگه می‌دارد و تصمیم می‌گیرد «الان باید
 * یادآوری شود یا نه». خودِ نمایش/نوتیفیکیشن در Dashboard انجام می‌شود.
 */
import { loadJSON, saveJSONStrict } from './storage';

export type ReminderConfig = {
  /** یادآور روزانه روشن باشد */
  enabled: boolean;
  /** ساعت یادآوری به‌صورت «HH:MM» با ارقام لاتین */
  time: string;
};

export const REMINDER_KEY = 'modiryar.reminder.v1';
/** آخرین روزی که یادآوری نمایش داده شد (برای اینکه روزی یک بار باشد) */
export const REMINDER_NUDGE_KEY = 'modiryar.reminder.nudge.v1';

export const DEFAULT_REMINDER: ReminderConfig = { enabled: false, time: '07:30' };

export async function loadReminder(): Promise<ReminderConfig> {
  const raw = await loadJSON<Partial<ReminderConfig> | null>(REMINDER_KEY, null);
  const time = typeof raw?.time === 'string' && /^\d{1,2}:\d{2}$/.test(raw.time) ? raw.time : DEFAULT_REMINDER.time;
  return { enabled: !!raw?.enabled, time };
}

export async function saveReminder(cfg: ReminderConfig): Promise<boolean> {
  return saveJSONStrict(REMINDER_KEY, cfg);
}

/** «HH:MM» → دقیقهٔ روز (۰ تا ۱۴۳۹)؛ ورودی نامعتبر → null */
export function minutesOfDay(time: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(time || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
  return h * 60 + mi;
}

/** آیا ساعت یادآوری امروز گذشته است؟ */
export function isPastReminder(now: Date, time: string): boolean {
  const target = minutesOfDay(time);
  if (target == null) return false;
  return now.getHours() * 60 + now.getMinutes() >= target;
}

/** آیا تا ساعت یادآوری امروز زمانی مانده است؟ */
export function untilReminder(now: Date, time: string): Date | null {
  const target = minutesOfDay(time);
  if (target == null) return null;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(target / 60), target % 60, 0, 0);
  return d.getTime() > now.getTime() ? d : null;
}

/** «07:30» → «۷:۳۰» برای نمایش */
export function displayTime(time: string): string {
  return String(time || '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]).replace(/^۰/, '');
}
