/**
 * «حذف داده‌های نمونه» — فقط همان چیزی پاک می‌شود که خودِ برنامه ساخته است.
 *
 * تاریخچهٔ ایرادها:
 *  ۱) ۱٫۰٫۱۷: پیش از این، پنج شورای ثابت مدرسه هم پاک می‌شدند و صفحهٔ شوراها
 *     برای همیشه خالی می‌ماند (راهی برای ساختن شورا در برنامه نیست). حالا
 *     خودِ شوراها می‌مانند و فقط صورت‌جلسه/اعضای نمونه پاک می‌شود.
 *  ۲) ۱٫۰٫۱۹: نسخهٔ قبلی **همهٔ** رکوردها را پاک می‌کرد؛ یعنی دانش‌آموزانی که
 *     مدیر خودش (با دست یا از فایل PDF/Excel) اضافه کرده بود هم از بین
 *     می‌رفت. حالا «دادهٔ نمونه» شناسنامه دارد: `seed()` شناسهٔ تک‌تک
 *     رکوردهایی که می‌سازد را در `data.sampleIds` ثبت می‌کند و این تابع فقط
 *     همان شناسه‌ها را حذف می‌کند. هر رکوردی که شناسه‌اش در این فهرست نباشد
 *     (= ساختهٔ کاربر) دست‌نخورده می‌ماند.
 *
 * برای نصب‌های قدیمی که `sampleIds` ندارند، تشخیص «نمونه بودن» از روی اثر
 * انگشتِ داده‌های نمونه انجام می‌شود (شناسه‌های ثابت c1/c2/c3، co1…co5،
 * ev1…ev6، d1…d3 و شماره‌تلفن‌های نمونهٔ ۰۹۱۲۰۰۰۰۰xx / ۰۹۱۳۰۰۰۰۰xx).
 * این مسیر محافظه‌کارانه است: هر رکورد مشکوک نگه داشته می‌شود.
 */
import type { DataShape, Student, SchoolClass } from '../model/types';

/** بخش‌هایی که رکورد نمونه‌شان پاک می‌شود */
export const SAMPLE_SECTIONS = [
  'classes',
  'students',
  'teachers',
  'schedule',
  'exams',
  'meetings',
  'visits',
  'sessions',
  'events',
  'documents',
  'links',
  'sms',
  'plans',
  'receipts',
  'payments',
  'contributions',
  'finance',
  'classVisits',
] as const;

export type SampleRegistry = Partial<Record<(typeof SAMPLE_SECTIONS)[number], string[]>>;

// ─────────────────────────── اثر انگشت دادهٔ نمونه ───────────────────────────
const SAMPLE_STUDENT_PHONE = /^09120{5}\d{2}$/;
const SAMPLE_TEACHER_PHONE = /^09130{5}\d{2}$/;
const SAMPLE_CLASS_IDS = ['c1', 'c2', 'c3'];
const SAMPLE_COUNCIL_IDS = ['co1', 'co2', 'co3', 'co4', 'co5'];

/** آیا این شماره، شمارهٔ نمونهٔ برنامه است؟ */
export function isSamplePhone(phone?: string): boolean {
  const p = (phone || '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^\d]/g, '');
  return SAMPLE_STUDENT_PHONE.test(p) || SAMPLE_TEACHER_PHONE.test(p);
}

/**
 * رکوردهای نمونه در نصب‌های قدیمی (بدون `sampleIds`).
 * فقط چیزهایی که با اطمینان «نمونه»اند برمی‌گردند.
 */
export function legacySampleRegistry(data: DataShape): SampleRegistry {
  const byId = (arr: any[] | undefined, re?: RegExp) =>
    (arr || []).filter((x) => !!x?.id && (!re || re.test(String(x.id)))).map((x) => String(x.id));

  const sampleClasses = (data.classes || []).filter(
    (c) => SAMPLE_CLASS_IDS.includes(String(c.id)) || (c.students || []).some((s) => isSamplePhone(s.parentPhone)),
  );
  const sampleClassNames = new Set(sampleClasses.map((c) => c.name));

  return {
    classes: legacyIds(sampleClasses),
    students: (data.classes || []).flatMap((c) => (c.students || []).filter((s) => isSamplePhone(s.parentPhone)).map((s) => s.id)),
    teachers: (data.teachers || []).filter((t) => t.role !== 'manager' && isSamplePhone(t.phone)).map((t) => t.id),
    // رکوردهای نمونه‌ای که شناسهٔ ثابت دارند
    events: byId(data.events, /^ev\d+$/),
    documents: byId(data.documents, /^d\d+$/),
    links: byId(data.links, /^l\d+$/),
    sms: byId(data.sms, /^sm\d+$/),
    plans: byId(data.plans, /^pl\d+$/),
    visits: byId(data.visits, /^v\d+$/),
    meetings: byId(data.meetings, /^m\d+$/),
    // برنامهٔ کلاسی/امتحان‌های نمونه: ردیف‌هایی که به کلاس نمونه اشاره می‌کنند
    schedule: (data.schedule || []).filter((r) => sampleClassNames.has(r.className)).map((r) => r.id),
    exams: (data.exams || []).filter((r) => sampleClassNames.has(r.className)).map((r) => r.id),
    sessions: (data.councils || []).flatMap((c) => (c.sessions || []).filter((s) => /^se\d+$/.test(String(s.id))).map((s) => s.id)),
  };

  function legacyIds(list: { id: string }[]): string[] {
    return list.map((x) => String(x.id));
  }
}

/** فهرست شناسه‌های نمونه — از شناسنامهٔ seed یا (برای نصب قدیمی) اثر انگشت */
export function getSampleRegistry(data: DataShape): SampleRegistry {
  return data.sampleIds && Object.keys(data.sampleIds).length ? data.sampleIds : legacySampleRegistry(data);
}

/** آیا داده‌ای برای پاک کردن وجود دارد؟ (برای متن دکمه/پیام) */
export function hasSampleData(data: DataShape): boolean {
  const reg = getSampleRegistry(data);
  return Object.values(reg).some((ids) => Array.isArray(ids) && ids.length > 0);
}

const keepNotIn = <T extends { id: string }>(list: T[] | undefined, ids: Set<string>): T[] =>
  (list || []).filter((x) => !ids.has(String(x.id)));

/**
 * پاک‌کردن داده‌های نمونه:
 *  - رکوردهای نمونه حذف می‌شوند، رکوردهای ساختهٔ کاربر می‌مانند.
 *  - کلاس نمونه‌ای که کاربر در آن دانش‌آموز واقعی ثبت کرده حذف نمی‌شود.
 *  - ساختار (پنج شورا، چک‌لیست‌ها، دسته‌های مالی، تقویم، تنظیمات، پروفایل) می‌ماند.
 */
export function clearedSampleData(data: DataShape): DataShape {
  const reg = getSampleRegistry(data);
  const set = (k: keyof SampleRegistry) => new Set<string>((reg[k] || []).map(String));

  const sampleClassIds = set('classes');
  const sampleStudentIds = set('students');
  const sampleTeacherIds = set('teachers');
  const sampleSessionIds = set('sessions');

  const classes: SchoolClass[] = (data.classes || []).map((c) => ({
    ...c,
    students: keepNotIn(c.students as Student[], sampleStudentIds),
  }));

  // کلاس نمونه فقط وقتی حذف می‌شود که هیچ دانش‌آموزی در آن نمانده باشد
  const removedClassNames = new Set<string>();
  const keptClasses = classes.filter((c) => {
    const isEmpty = (c.students || []).length === 0;
    if (sampleClassIds.has(String(c.id)) && isEmpty) {
      removedClassNames.add(c.name);
      return false;
    }
    return true;
  });

  // حضور و غیاب: ثبت‌های دانش‌آموزان/کلاس‌های حذف‌شده پاک می‌شوند، بقیه می‌مانند
  const attendance: DataShape['attendance'] = {};
  for (const [dateKey, byClass] of Object.entries(data.attendance || {})) {
    const nextByClass: Record<string, Record<string, string>> = {};
    for (const [classId, byStudent] of Object.entries(byClass || {})) {
      if (removedClassNames.size) {
        const cls = (data.classes || []).find((c) => String(c.id) === String(classId));
        if (cls && removedClassNames.has(cls.name)) continue;
      }
      const nextByStudent: Record<string, string> = {};
      for (const [studentId, status] of Object.entries(byStudent || {})) {
        if (sampleStudentIds.has(String(studentId))) continue;
        nextByStudent[studentId] = status as string;
      }
      if (Object.keys(nextByStudent).length) nextByClass[classId] = nextByStudent;
    }
    if (Object.keys(nextByClass).length) attendance[dateKey] = nextByClass as any;
  }

  return {
    ...data,
    classes: keptClasses,
    // رکورد «مدیر» همیشه می‌ماند (هویت خود مدرسه است، نه دادهٔ نمونه)
    teachers: (data.teachers || []).filter((t) => t.role === 'manager' || !sampleTeacherIds.has(String(t.id))),
    attendance,
    schedule: keepNotIn(data.schedule, set('schedule')),
    schedulePeriods: data.schedulePeriods || {},
    exams: keepNotIn(data.exams, set('exams')),
    meetings: keepNotIn(data.meetings, set('meetings')),
    visits: keepNotIn(data.visits, set('visits')),
    // ساختار پنج شورا می‌ماند؛ فقط صورت‌جلسه‌های نمونه پاک می‌شوند
    councils: (data.councils || []).map((c) => ({
      ...c,
      memberIds: c.memberIds || [],
      studentMemberIds: c.studentMemberIds || [],
      sessions: keepNotIn(c.sessions, sampleSessionIds),
    })),
    events: keepNotIn(data.events, set('events')),
    documents: keepNotIn(data.documents, set('documents')),
    links: keepNotIn(data.links, set('links')),
    sms: keepNotIn(data.sms, set('sms')),
    plans: keepNotIn(data.plans, set('plans')),
    receipts: keepNotIn(data.receipts, set('receipts')),
    payments: keepNotIn(data.payments, set('payments')),
    contributions: keepNotIn(data.contributions, set('contributions')),
    finance: keepNotIn(data.finance, set('finance')),
    classVisits: keepNotIn(data.classVisits, set('classVisits')),
    // شناسنامه پاک می‌شود تا دکمهٔ حذف دیگر کاری نکند (و دادهٔ کاربر هرگز نخورد)
    sampleIds: {},
  };
}

/** شناسه‌های ثابت شوراها — برای بازسازی ساختار در صورت نیاز */
export const DEFAULT_COUNCIL_IDS = SAMPLE_COUNCIL_IDS;
