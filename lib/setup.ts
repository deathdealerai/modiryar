/**
 * مدیریار — «درصد راه‌اندازی مدرسه»
 *
 * چرا؟ اپی که نیمه‌کاره راه بیفتد، نیمه‌کاره هم رها می‌شود. این ماژول
 * از روی خودِ داده می‌گوید مدرسه تا کجا راه افتاده و «قدم بعدی» چیست؛
 * همان چیزی که مدیر را تا ۱۰۰٪ می‌کشاند و باعث می‌شود اپ را نیمه‌کاره
 * نگذارد. کاملاً خالص و آزمون‌پذیر است.
 */
import type { DataShape } from './model/types';
import { dayHasRecords } from './habit';

export type SetupStep = {
  id: string;
  title: string;
  hint: string;
  done: boolean;
  /** کجا برود تا این قدم را کامل کند */
  target: { tab?: number; screen?: string; params?: any };
};

export type SetupProgress = {
  done: number;
  total: number;
  percent: number;
  complete: boolean;
  steps: SetupStep[];
  next: SetupStep | null;
};

/** نام پیش‌فرضِ دادهٔ نمونه — تا وقتی تغییر نکرده، «تکمیل» حساب نمی‌شود */
const SEED_SCHOOL = 'مدیر یار';
const SEED_MANAGER = 'مدیر مدرسه';

export function buildSetup(data: DataShape): SetupProgress {
  const school = String(data.profile?.school || '').trim();
  const manager = String(data.profile?.manager || '').trim();
  const students = (data.classes || []).reduce((a, c) => a + (c.students?.length || 0), 0);
  const anyAttendance = Object.keys(data.attendance || {}).some((k) => dayHasRecords((data.attendance as any)[k]));
  const hasFinance = (data.finance || []).length > 0 || (data.receipts || []).length > 0 || (data.payments || []).length > 0;
  const hasCalendar = (data.events || []).length > 0;
  const hasPlans = ((data.plans || []) as any[]).length > 0;

  const steps: SetupStep[] = [
    {
      id: 'profile',
      title: 'مشخصات مدرسه و مدیر',
      hint: 'نام مدرسه، نام مدیر و مقطع را در تنظیمات کامل کن',
      done: !!school && !!manager && (school !== SEED_SCHOOL || manager !== SEED_MANAGER),
      target: { screen: 'Settings' },
    },
    {
      id: 'classes',
      title: 'کلاس‌ها و دانش‌آموزان',
      hint: 'کلاس بساز یا فهرست دانش‌آموزان را از اکسل وارد کن',
      done: (data.classes || []).some((c) => (c.students?.length || 0) > 0),
      target: { tab: 1 },
    },
    {
      id: 'teachers',
      title: 'پرسنل مدرسه',
      hint: 'نام دبیران و همکاران را وارد کن تا برنامه و بازدید دقیق شود',
      done: (data.teachers || []).length > 0,
      target: { tab: 1 },
    },
    {
      id: 'schedule',
      title: 'برنامهٔ کلاسی',
      hint: 'برنامهٔ هفتگی را بچین؛ بعداً یک‌ضربه‌ای چاپ و ارسال می‌شود',
      done: (data.schedule || []).length > 0,
      target: { screen: 'Schedule' },
    },
    {
      id: 'attendance',
      title: 'اولین حضور و غیاب',
      hint: 'حضور امروز را ثبت کن — ۳۰ ثانیه',
      done: anyAttendance,
      target: { tab: 1 },
    },
    {
      id: 'finance',
      title: 'اولین سند مالی',
      hint: 'یک دریافت یا پرداخت ثبت کن تا خلاصهٔ مالی زنده شود',
      done: hasFinance,
      target: { tab: 3 },
    },
    {
      id: 'calendar',
      title: 'تقویم و آلارم',
      hint: 'یک رویداد یا آلارم بگذار تا چیزی از دست نرود',
      done: hasCalendar,
      target: { tab: 4 },
    },
    {
      id: 'plans',
      title: 'اولین کار در برنامه‌ریزی',
      hint: 'یک کار با اولویت و مسئول ثبت کن',
      done: hasPlans,
      target: { tab: 2 },
    },
  ];

  const done = steps.filter((s) => s.done).length;
  const total = steps.length;
  return {
    done,
    total,
    percent: Math.round((done / total) * 100),
    complete: done === total,
    steps,
    next: steps.find((s) => !s.done) || null,
  };
}

/** جملهٔ کوتاه «قدم بعدی» برای کارت داشبورد */
export function setupMessage(p: SetupProgress): string {
  if (p.complete) return 'مدرسهٔ تو کامل راه‌اندازی شده — از امروز فقط نگه‌داری کن.';
  if (!p.next) return '';
  if (p.done === 0) return 'از این‌جا شروع کن: مشخصات مدرسه را کامل کن.';
  if (p.percent >= 70) return `نزدیک پایان هستی — قدم بعد: ${p.next.title}.`;
  return `قدم بعد: ${p.next.title} — ${p.next.hint}`;
}
