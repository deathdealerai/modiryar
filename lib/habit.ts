/**
 * مدیریار — «عادت روزانه»
 *
 * هدف: مدیر هر روز برنامه را باز کند و بداند چه چیزی روی زمین مانده.
 * ستون فقرات این عادت، «ثبت حضور روز» است؛ چون تنها کاری است که هر روز
 * انجام می‌شود و نتیجه‌اش همان روز به چشم می‌آید. از روی همین داده‌ها
 * زنجیرهٔ روزهای پیاپی (streak) حساب می‌شود.
 *
 * همهٔ محاسبه‌ها خالص‌اند (بدون وابستگی به React) تا آزمون‌پذیر بمانند.
 */
import { shiftKey } from './persian';

/** dateKey → classId → studentId → وضعیت */
export type AttendanceMap = Record<string, Record<string, Record<string, string>>>;

/** آیا برای این روز دست‌کم یک وضعیت حضور ثبت شده است؟ */
export function dayHasRecords(day: Record<string, Record<string, string>> | undefined | null): boolean {
  if (!day) return false;
  return Object.values(day).some((cls) => !!cls && Object.keys(cls).length > 0);
}

/** روزهایی که حضورشان ثبت شده، مرتب از قدیم به جدید */
export function recordedDays(attendance: AttendanceMap | undefined | null): string[] {
  const map = attendance || {};
  return Object.keys(map)
    .filter((k) => dayHasRecords(map[k]))
    .sort();
}

export type StreakInfo = {
  /** روزهای پیاپی تا امروز (اگر امروز ثبت نشده باشد، تا دیروز) */
  current: number;
  /** بلندترین زنجیرهٔ ثبت‌شده در کل تاریخ */
  best: number;
  /** شمار روزهای ثبت‌شده */
  total: number;
  todayDone: boolean;
  yesterdayDone: boolean;
  /** آخرین روزِ ثبت‌شده (کلید شمسی) */
  lastKey: string | null;
  /** هفت روز اخیر، از قدیم به جدید */
  week: { key: string; done: boolean; isToday: boolean }[];
};

/**
 * محاسبهٔ زنجیره. اگر امروز ثبت شده باشد از امروز و اگر نه از دیروز
 * شمرده می‌شود؛ این‌طور «زنجیره» با گذشتن نیمه‌شبِ روزِ ثبت‌نشده
 * ناگهان صفر نمی‌شود و مدیر فرصت جبران دارد.
 */
export function computeStreak(attendance: AttendanceMap | undefined | null, todayKey: string): StreakInfo {
  const days = recordedDays(attendance);
  const set = new Set(days);
  const todayDone = set.has(todayKey);
  const yesterdayKey = shiftKey(todayKey, -1);
  const yesterdayDone = set.has(yesterdayKey);

  let cursor = todayDone ? todayKey : yesterdayKey;
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = shiftKey(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  days.forEach((k) => {
    run = prev && shiftKey(prev, 1) === k ? run + 1 : 1;
    if (run > best) best = run;
    prev = k;
  });

  const week = Array.from({ length: 7 }, (_, i) => {
    const key = shiftKey(todayKey, i - 6);
    return { key, done: set.has(key), isToday: key === todayKey };
  });

  return {
    current,
    best: Math.max(best, current),
    total: days.length,
    todayDone,
    yesterdayDone,
    lastKey: days.length ? days[days.length - 1] : null,
    week,
  };
}

/** پیام کوتاه انگیزشی بر پایهٔ زنجیره — برای کارت داشبورد */
export function streakMessage(info: StreakInfo): string {
  if (info.todayDone && info.current >= 10) return `زنجیرهٔ ${info.current} روزه! ثبت امروز هم انجام شد.`;
  if (info.todayDone && info.current > 1) return `امروز ثبت شد — زنجیره ${info.current} روزه شد.`;
  if (info.todayDone) return 'امروز ثبت شد؛ فردا هم همین‌جا منتظرت هستیم.';
  if (info.current > 0) return `زنجیره‌ات ${info.current} روزه است؛ امروز را ثبت کن تا نشکند.`;
  if (info.total > 0) return 'زنجیره‌ات شکسته؛ با ثبت امروز از نو شروع کن.';
  return 'اولین روز ثبت را انجام بده تا زنجیره‌ات شروع شود.';
}
