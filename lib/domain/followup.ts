/**
 * مدیریار — «پروندهٔ پیگیری غیبت»
 *
 * حلقه‌ای که پیش‌تر ناقص بود: حضور ثبت می‌شد ولی معلوم نبود کدام غیبت
 * با ولی دانش‌آموز پیگیری شده و کدام بی‌پاسخ مانده است.
 *
 * این ماژول خالص است (بدون React، بدون ذخیره‌سازی) تا آزمون‌پذیر بماند:
 *   • فهرست غایبان یک روز/بازه، به‌همراه وضعیت پیگیری‌شان
 *   • ثبت وضعیت پیگیری (پیام فرستاده شد / تماس شد / حل شد)
 *   • متن پیام رسمی مدرسه برای ولی دانش‌آموز
 *   • آمار هفتگی «پیگیری‌شده / پیگیری‌نشده» برای گزارش هفتگی
 */
import type { DataShape, FollowUp, FollowUpChannel, FollowUpStatus } from '../model/types';
import { formatJalali } from '../persian';

/** شناسهٔ یکتای هر غیبت: روز + کلاس + دانش‌آموز */
export function followUpId(dateKey: string, classId: string, studentId: string): string {
  return `${dateKey}|${classId}|${studentId}`;
}

export type AbsentRow = {
  id: string;
  dateKey: string;
  classId: string;
  className: string;
  studentId: string;
  studentName: string;
  parentPhone?: string;
  /** وضعیت پیگیری ثبت‌شده (اگر باشد) */
  status?: FollowUpStatus;
  channel?: FollowUpChannel;
  note?: string;
  at?: number;
};

/** فهرست غایبان یک روز مشخص، با وضعیت پیگیری هر کدام */
export function absenteesOn(data: DataShape, dateKey: string): AbsentRow[] {
  const day = data.attendance?.[dateKey] || {};
  const marks = new Map<string, FollowUp>();
  (data.followups || []).forEach((f) => marks.set(f.id, f));
  const rows: AbsentRow[] = [];
  (data.classes || []).forEach((cls) => {
    const statuses = day[cls.id];
    if (!statuses) return;
    cls.students.forEach((st) => {
      if (statuses[st.id] !== 'absent') return;
      const id = followUpId(dateKey, cls.id, st.id);
      const mark = marks.get(id);
      rows.push({
        id,
        dateKey,
        classId: cls.id,
        className: cls.name,
        studentId: st.id,
        studentName: st.name,
        parentPhone: st.parentPhone,
        status: mark?.status,
        channel: mark?.channel,
        note: mark?.note,
        at: mark?.at,
      });
    });
  });
  return rows;
}

/** فهرست غایبان در چند روز (مرتب: تازه‌ترین روز اول) */
export function absenteesIn(data: DataShape, dateKeys: string[]): AbsentRow[] {
  return [...dateKeys].sort().reverse().flatMap((k) => absenteesOn(data, k));
}

/** ثبت یا به‌روزرسانی وضعیت پیگیری یک غیبت */
export function markFollowUp(
  list: FollowUp[],
  row: { id: string; dateKey: string; classId: string; studentId: string },
  status: FollowUpStatus,
  channel?: FollowUpChannel,
  note?: string,
  at: number = Date.now(),
): FollowUp[] {
  const next: FollowUp = {
    id: row.id,
    date: row.dateKey,
    classId: row.classId,
    studentId: row.studentId,
    status,
    channel,
    note,
    at,
  };
  const exists = list.some((f) => f.id === row.id);
  return exists ? list.map((f) => (f.id === row.id ? { ...f, ...next } : f)) : [...list, next];
}

/** برداشتن تیک پیگیری (بازگشت به حالت «در انتظار») */
export function clearFollowUp(list: FollowUp[], id: string): FollowUp[] {
  return list.filter((f) => f.id !== id);
}

export function isPending(row: AbsentRow): boolean {
  return !row.status;
}

/** آمار پیگیری برای یک بازه — همان چیزی که گزارش هفتگی لازم دارد */
export function followUpStats(data: DataShape, dateKeys: string[]) {
  const rows = absenteesIn(data, dateKeys);
  const messaged = rows.filter((r) => r.status === 'messaged').length;
  const called = rows.filter((r) => r.status === 'called').length;
  const resolved = rows.filter((r) => r.status === 'resolved').length;
  const pending = rows.filter((r) => !r.status).length;
  const total = rows.length;
  return {
    total,
    resolved,
    messaged,
    called,
    pending,
    /** درصد غیبت‌هایی که دست‌کم یک اقدام پیگیری داشته‌اند */
    coveredPercent: total ? Math.round(((total - pending) / total) * 100) : 0,
  };
}

/**
 * متن پیام رسمی مدرسه برای ولی دانش‌آموز.
 * لحن: اداری–محترمانه، کوتاه، بدون اتهام؛ با تاریخ شمسی و نام مدرسه/مدیر.
 */
export function buildAbsenceMessage(opts: {
  studentName: string;
  className: string;
  dateKey: string;
  school: string;
  manager: string;
  /** روزهای متوالی غیبت (اختیاری) — اگر ۲ یا بیشتر بود، جملهٔ جدا اضافه می‌شود */
  consecutiveDays?: number;
}): string {
  const date = safeJalali(opts.dateKey);
  const lines = [
    'بسمه تعالی',
    `اولیای محترم دانش‌آموز «${opts.studentName}» — کلاس ${opts.className}`,
    '',
    'با سلام و احترام،',
    `بدین‌وسیله به اطلاع می‌رساند فرزند شما در تاریخ ${date} در کلاس درس حاضر نبوده است.`,
    'خواهشمند است ضمن تماس با دفتر مدرسه، علت غیبت را تا پایان وقت اداری روز بعد به این واحد اعلام فرمایید.',
  ];
  if (opts.consecutiveDays && opts.consecutiveDays >= 2) {
    lines.push(`(توجه: این غیبت برای ${opts.consecutiveDays} روز متوالی تکرار شده است.)`);
  }
  lines.push('', 'پیشاپیش از همراهی و همکاری شما سپاسگزاریم.');
  const tail = [opts.school?.trim(), opts.manager?.trim() ? `مدیر مدرسه: ${opts.manager.trim()}` : '']
    .filter(Boolean)
    .join(' — ');
  if (tail) lines.push(tail);
  return lines.join('\n');
}

/** تاریخ شمسی خوانا؛ اگر کلید نامعتبر بود، خودِ کلید برگردانده می‌شود */
function safeJalali(dateKey: string): string {
  try {
    const [y, m, d] = String(dateKey).split('-').map((x) => Number(x));
    if (!y || !m || !d) return dateKey;
    return formatJalali(y, m, d);
  } catch {
    return dateKey;
  }
}

/** شمارهٔ تلفن، فقط ارقام انگلیسی — برای استفاده در پیوند sms:/tel: */
export function normalizePhone(phone?: string): string {
  const digits = String(phone || '').replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/\D/g, '');
  return digits;
}
