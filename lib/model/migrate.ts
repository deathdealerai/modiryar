/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * ارتقای دادهٔ ذخیره‌شده به ساختار نسخهٔ جاری — بدون از دست رفتن اطلاعات
 * ------------------------------------------------------------------ */
import { uid } from './ids';
import { toJalali } from '../persian';
import { jalaliKey } from '../persian';
import { seed } from './seed';
import type { DataShape } from './types';

// ---------- Migration ----------
/**
 * موارد الزامی چک‌لیست‌ها که در نسخه‌های قبلی نبوده‌اند.
 * هنگام بارگذاری داده‌های قبلی، این موارد فقط «افزوده» می‌شوند؛
 * وضعیت آیتم‌های موجود کاربر دست‌نخورده می‌ماند.
 */
const REQUIRED_CHECKLIST_ITEMS: Record<string, string[]> = {
  cl1: [
    'کپسول آتش‌نشانی تاریخ دارد (شارژ و اعتبار)',
    'فضاهای پرخطر ایمن‌سازی شده‌اند',
    'جعبهٔ کمک‌های اولیه کامل است',
  ],
  cl2: [
    'ثبت غیبت‌ها',
    'اطلاع‌رسانی غیبت‌ها به اولیا',
  ],
};

/** روزِ نسبت‌دادن تیک‌های قدیمی: روز آخرین ذخیره (اگر بود) وگرنه امروز */
function legacyDayKey(loaded: Record<string, any>): string {
  const at = loaded?._savedAt ? new Date(loaded._savedAt) : null;
  const g = at && !Number.isNaN(at.getTime()) ? at : new Date();
  const [jy, jm, jd] = toJalali(g.getFullYear(), g.getMonth() + 1, g.getDate());
  return jalaliKey(jy, jm, jd);
}

const AVATAR_ID_SET = ['male-serious', 'male-thoughtful', 'male-happy', 'female-serious', 'female-thoughtful', 'female-happy'];

/** بخش‌هایی که «پیکربندی»اند و اگر نبودند، مقدار پیش‌فرض می‌گیرند */
const CONFIG_KEYS = ['calendarSettings', 'incomeCategories', 'expenseCategories', 'academicYears', 'profile', 'schedulePeriods'] as const;
/** بخش‌هایی که «رکورد کاربر»اند؛ برای کاربر قدیمی هرگز با داده‌ی نمونه پر نمی‌شوند */
const RECORD_KEYS = [
  'classes', 'teachers', 'attendance', 'schedule', 'exams', 'meetings', 'visits', 'councils',
  'events', 'links', 'sms', 'documents', 'checklists', 'contributions', 'finance', 'receipts',
  'payments', 'classVisits', 'plans', 'moduleOrder', 'followups',
] as const;

/**
 * ارتقای داده‌های ذخیره‌شدهٔ کاربر به ساختار نسخهٔ جاری (بدون از دست رفتن اطلاعات)
 *
 * نکتهٔ مهم (رفع باگ): پایهٔ مهاجرت دیگر «داده‌های نمونه» نیست؛
 * اگر بخشی از داده نزد کاربر نبود، خالی می‌ماند تا داده‌ی نمونه با
 * اطلاعات واقعی مدرسه قاطی نشود. داده‌های نمونه فقط در نصب تازه می‌آید.
 */
export function migrate(loaded: Partial<DataShape> & Record<string, any>): DataShape {
  const defaults = seed();
  const base = { ...defaults } as DataShape & Record<string, any>;

  // رکوردهای کاربر: فقط همان چیزی که داشت، وگرنه خالی
  // ⚠ رفع باگ ۱٫۰٫۱۶: «حضور و غیاب» شیء است (روز → کلاس → دانش‌آموز) نه آرایه؛
  // پیش‌تر این کلید هم با شرط آرایه پاک می‌شد و با هر بار باز شدن برنامه
  // همهٔ ثبت‌های حضور از بین می‌رفت.
  RECORD_KEYS.forEach((k) => {
    const v = (loaded as any)[k];
    if (k === 'attendance') {
      (base as any)[k] = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
      return;
    }
    (base as any)[k] = Array.isArray(v) ? v : [];
  });
  // چک‌لیست روزبه‌روز: ساختار تازه (۱٫۰٫۱۶). تیک‌های قدیمی که فقط در
  // `item.status` بودند، به همان روزِ آخرین ذخیره نسبت داده می‌شوند تا از
  // فهرست امروز بیرون بمانند و گم نشوند.
  const loadedDays = (loaded as any).checklistDays;
  if (loadedDays && typeof loadedDays === 'object' && !Array.isArray(loadedDays)) {
    (base as any).checklistDays = loadedDays;
  } else {
    const legacy: Record<string, Record<string, Record<string, string>>> = {};
    const dayKey = legacyDayKey(loaded);
    (Array.isArray((loaded as any).checklists) ? ((loaded as any).checklists as any[]) : []).forEach((cl: any) => {
      (cl?.items || []).forEach((it: any) => {
        const st = it?.status;
        if (st === 'done' || st === 'fail') {
          legacy[dayKey] = legacy[dayKey] || {};
          legacy[dayKey][cl.id] = legacy[dayKey][cl.id] || {};
          legacy[dayKey][cl.id][it.id] = st;
        }
      });
    });
    (base as any).checklistDays = legacy;
  }

  // پیکربندی‌ها: اگر نبود، پیش‌فرض
  CONFIG_KEYS.forEach((k) => {
    const v = (loaded as any)[k];
    (base as any)[k] = v != null ? v : (defaults as any)[k];
  });
  // سایر کلیدهای ناشناخته (سازگاری به‌جلو)
  Object.keys(loaded || {}).forEach((k) => {
    if (!(k in (base as any))) (base as any)[k] = (loaded as any)[k];
  });

  base.academicYear = typeof loaded.academicYear === 'string' && loaded.academicYear
    ? loaded.academicYear
    : defaults.academicYear;

  // ۱) آیتم‌های تازهٔ چک‌لیست‌ها (فقط افزودن، بدون تغییر وضعیت موجود)
  if (Array.isArray(base.checklists)) {
    base.checklists = base.checklists.map((c) => {
      const required = REQUIRED_CHECKLIST_ITEMS[c.id];
      if (!required || !Array.isArray(c.items)) return c;
      const have = new Set(c.items.map((i) => (i.text || '').trim()));
      const missing = required.filter((t) => !have.has(t));
      if (!missing.length) return c;
      return { ...c, items: [...c.items, ...missing.map((t) => ({ id: uid(), text: t, status: 'none' as const }))] };
    });
  }

  // ۱٫۵) چک‌لیست «بهداشت و فضا» آیکون اختصاصی تصویری می‌گیرد (نسخهٔ ۱٫۰٫۱۱)
  if (Array.isArray(base.checklists)) {
    base.checklists = base.checklists.map((c) => (c.id === 'cl1' && c.icon !== 'school-on-hand' ? { ...c, icon: 'school-on-hand' } : c));
  }

  // ۲) پلنر: کاربر قدیمی با پلنر خالی شروع می‌کند
  if (!Array.isArray((loaded as any).plans)) base.plans = [];
  // پیگیری غیبت — نسخهٔ ۱٫۳٫۰ به بعد؛ در داده‌های قدیمی نیست
  if (!Array.isArray((loaded as any).followups)) base.followups = [];

  // ۳) سال تحصیلی روی رکوردهای تاریخ‌دار (امتحان، جلسه، بازدید، مالی، بازدید کلاس)
  const Y = base.academicYear;
  const stamp = <T extends { year?: string }>(list: T[] | undefined): T[] =>
    (list || []).map((r) => (r && !r.year ? { ...r, year: Y } : r));
  base.exams = stamp(base.exams);
  base.meetings = stamp(base.meetings);
  base.visits = stamp(base.visits);
  base.receipts = stamp(base.receipts);
  base.payments = stamp(base.payments);
  base.contributions = stamp(base.contributions);
  base.finance = stamp(base.finance);
  base.classVisits = stamp(base.classVisits);

  // ۳٫۵) «موجه» از برنامه حذف شد؛ رکوردهای قدیمی به «غایب» تبدیل می‌شوند
  //      (بدون حذف داده: حضور و تأخیر دست‌نخورده می‌مانند)
  if (base.attendance && typeof base.attendance === 'object') {
    const fixed: Record<string, any> = {};
    Object.keys(base.attendance as any).forEach((dateKey) => {
      const day = (base.attendance as any)[dateKey] || {};
      const dayOut: Record<string, any> = {};
      Object.keys(day).forEach((classId) => {
        const rec = day[classId] || {};
        const recOut: Record<string, any> = {};
        Object.keys(rec).forEach((studentId) => {
          recOut[studentId] = rec[studentId] === 'excused' ? 'absent' : rec[studentId];
        });
        dayOut[classId] = recOut;
      });
      fixed[dateKey] = dayOut;
    });
    base.attendance = fixed as any;
  }

  // ۳.۵) شناسنامهٔ داده‌های نمونه: فقط اگر خودِ داده ذخیره کرده باشد؛
  //      نصب قدیمی این کلید را ندارد و «حذف داده‌های نمونه» از اثر انگشت
  //      شناسه‌ها/شماره‌ها استفاده می‌کند (legacySampleRegistry).
  (base as any).sampleIds =
    loaded && typeof (loaded as any).sampleIds === 'object' && !Array.isArray((loaded as any).sampleIds)
      ? (loaded as any).sampleIds
      : undefined;

  // ۴) آواتار معتبر
  const gender: 'male' | 'female' = base.profile?.gender === 'female' ? 'female' : 'male';
  const avatar = base.profile?.avatarId;
  if (!avatar || !AVATAR_ID_SET.includes(avatar)) {
    base.profile = { ...(base.profile as any), gender, avatarId: gender === 'female' ? 'female-happy' : 'male-happy' };
  }

  return base as DataShape;
}
