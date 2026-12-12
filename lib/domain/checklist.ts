/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق «چک‌لیست روزانه» — خالص و مستقل از رابط کاربری.
 *
 * پیش از این، وضعیت هر آیتم (`item.status`) یک مقدار کلی بود؛ یعنی تیک دیروز
 * در فهرست امروز هم دیده می‌شد. اکنون وضعیت‌ها «روزبه‌روز» جدا ذخیره می‌شوند:
 *
 *   checklistDays[dateKey][checklistId][itemId] = 'none' | 'done' | 'fail'
 *
 * پس کارهای هر روز روی همان روز می‌ماند و امروز از صفر شروع می‌شود.
 */
import type { Checklist, CheckStatus } from '../model/types';

export type ChecklistDays = Record<string, Record<string, Record<string, CheckStatus>>>;

export type ChecklistDayStat = {
  id: string;
  name: string;
  icon: string;
  done: number;
  fail: number;
  none: number;
  total: number;
  pct: number;
};

export type ChecklistDayReport = {
  dateKey: string;
  per: ChecklistDayStat[];
  done: number;
  fail: number;
  total: number;
  pct: number;
  /** آیا برای این روز چیزی ثبت شده است؟ */
  touched: boolean;
};

/** وضعیت یک آیتم در یک روز مشخص */
export function itemStatus(days: ChecklistDays | undefined, dateKey: string, checklistId: string, itemId: string): CheckStatus {
  return days?.[dateKey]?.[checklistId]?.[itemId] || 'none';
}

/** وضعیت‌های ثبت‌شدهٔ یک چک‌لیست در یک روز */
export function checklistDayRecords(days: ChecklistDays | undefined, dateKey: string, checklistId: string): Record<string, CheckStatus> {
  return days?.[dateKey]?.[checklistId] || {};
}

/** تغییر وضعیت یک آیتم در یک روز (بدون تغییر شیء ورودی) */
export function setItemStatus(
  days: ChecklistDays | undefined,
  dateKey: string,
  checklistId: string,
  itemId: string,
  status: CheckStatus,
): ChecklistDays {
  const next: ChecklistDays = { ...(days || {}) };
  const day = { ...(next[dateKey] || {}) };
  const list = { ...(day[checklistId] || {}) };
  if (status === 'none') delete list[itemId];
  else list[itemId] = status;
  if (Object.keys(list).length) day[checklistId] = list;
  else delete day[checklistId];
  if (Object.keys(day).length) next[dateKey] = day;
  else delete next[dateKey];
  return next;
}

/** وضعیت بعدی در چرخهٔ «انجام‌نشده → انجام‌شده → نیازمند پیگیری → انجام‌نشده» */
export function nextCheckStatus(status: CheckStatus): CheckStatus {
  return status === 'none' ? 'done' : status === 'done' ? 'fail' : 'none';
}

/** آمار چک‌لیست‌ها در یک روز مشخص (برای تقویم و کارت «کارهای امروز») */
export function checklistDayReport(days: ChecklistDays | undefined, checklists: Checklist[], dateKey: string): ChecklistDayReport {
  const per: ChecklistDayStat[] = checklists.map((c) => {
    const rec = checklistDayRecords(days, dateKey, c.id);
    const done = c.items.filter((i) => rec[i.id] === 'done').length;
    const fail = c.items.filter((i) => rec[i.id] === 'fail').length;
    const total = c.items.length;
    return { id: c.id, name: c.name, icon: c.icon, done, fail, none: Math.max(0, total - done - fail), total, pct: total ? done / total : 0 };
  });
  const done = per.reduce((a, x) => a + x.done, 0);
  const fail = per.reduce((a, x) => a + x.fail, 0);
  const total = per.reduce((a, x) => a + x.total, 0);
  return { dateKey, per, done, fail, total, pct: total ? done / total : 0, touched: done + fail > 0 };
}

/** آیا در این روز آیتمی تیک خورده است؟ (برای نقطهٔ نشانگر در تقویم) */
export function checklistDayTouched(days: ChecklistDays | undefined, dateKey: string): boolean {
  const day = days?.[dateKey];
  if (!day) return false;
  return Object.values(day).some((list) => Object.keys(list).length > 0);
}
