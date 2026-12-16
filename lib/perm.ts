/**
 * مدیریار — ماتریس مجوز نقش‌ها.
 * فاز ۱ (مدل چندنویسنده): دو نقش «مدیر» و «معاون» روی یک دستگاه.
 * قاعدهٔ کلی: معاون همهٔ کارهای روزانه را می‌کند، ولی کارهای «ساختاری و
 * برگشت‌ناپذیر» (حذف، تنظیمات مدرسه، بازگردانی پشتیبان، مدیریت کاربران) با مدیر است.
 */

export type Role = 'owner' | 'deputy';

export type Action =
  | 'attendance.record'
  | 'student.create'
  | 'student.edit'
  | 'student.delete'
  | 'teacher.edit'
  | 'teacher.delete'
  | 'class.delete'
  | 'meeting.record'
  | 'visit.record'
  | 'council.record'
  | 'finance.view'
  | 'finance.edit'
  | 'report.export'
  | 'settings.profile'
  | 'settings.year'
  | 'data.restore'
  | 'data.reset'
  | 'users.manage';

type Rule = { owner: boolean; deputy: boolean; label: string };

export const PERMISSIONS: Record<Action, Rule> = {
  'attendance.record': { owner: true, deputy: true, label: 'ثبت و اصلاح حضور و غیاب' },
  'student.create': { owner: true, deputy: true, label: 'افزودن دانش‌آموز' },
  'student.edit': { owner: true, deputy: true, label: 'ویرایش دانش‌آموز' },
  'student.delete': { owner: true, deputy: false, label: 'حذف دانش‌آموز' },
  'teacher.edit': { owner: true, deputy: true, label: 'افزودن و ویرایش پرسنل' },
  'teacher.delete': { owner: true, deputy: false, label: 'حذف پرسنل' },
  'class.delete': { owner: true, deputy: false, label: 'حذف کلاس' },
  'meeting.record': { owner: true, deputy: true, label: 'ثبت جلسات با اولیا' },
  'visit.record': { owner: true, deputy: true, label: 'ثبت مراجعات و بازدید کلاس' },
  'council.record': { owner: true, deputy: true, label: 'ثبت شوراها' },
  'finance.view': { owner: true, deputy: true, label: 'مشاهدهٔ امور مالی' },
  'finance.edit': { owner: true, deputy: false, label: 'ثبت و ویرایش امور مالی' },
  'report.export': { owner: true, deputy: true, label: 'ساخت گزارش و خروجی' },
  'settings.profile': { owner: true, deputy: false, label: 'تغییر پروفایل مدرسه' },
  'settings.year': { owner: true, deputy: false, label: 'تغییر سال تحصیلی' },
  'data.restore': { owner: true, deputy: false, label: 'بازگردانی پشتیبان' },
  'data.reset': { owner: true, deputy: false, label: 'حذف دادهٔ نمونه و بازنشانی' },
  'users.manage': { owner: true, deputy: false, label: 'مدیریت کاربران مدرسه' },
};

export const ROLE_LABEL: Record<Role, string> = { owner: 'مدیر', deputy: 'معاون' };

export function can(role: Role | undefined, action: Action): boolean {
  if (!role) return true; // پیش از بارگذاری کاربران (حالت تک‌کاربرهٔ قدیم) همه‌چیز باز است
  const rule = PERMISSIONS[action];
  return rule ? rule[role] : true;
}

/** «فقط مدیر» بودن یک کار — برای نمایش قفل در رابط */
export function isOwnerOnly(action: Action): boolean {
  const r = PERMISSIONS[action];
  return !!r && r.owner && !r.deputy;
}

/** فهرست کارها به تفکیک نقش — برای جدول تنظیمات */
export function permissionRows(): { action: Action; label: string; owner: boolean; deputy: boolean }[] {
  return (Object.keys(PERMISSIONS) as Action[]).map((a) => ({
    action: a,
    label: PERMISSIONS[a].label,
    owner: PERMISSIONS[a].owner,
    deputy: PERMISSIONS[a].deputy,
  }));
}
