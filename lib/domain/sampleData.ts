/**
 * «حذف داده‌های نمونه» — فقط محتوای نمونه پاک می‌شود، نه ساختار برنامه.
 *
 * ایراد پیدا‌شده در تست: پس از حذف داده‌های نمونه، پنج شورای ثابت مدرسه
 * (مدرسه، دبیران، دانش‌آموزی، انجمن اولیا، مالی) هم پاک می‌شدند و صفحهٔ
 * شوراها برای همیشه خالی می‌ماند، چون راهی برای ساختن شورا در برنامه نیست.
 * اکنون خودِ شوراها می‌مانند و فقط صورت‌جلسه‌ها و اعضای نمونه پاک می‌شوند.
 */
import type { DataShape } from '../model/types';

export function clearedSampleData(data: DataShape): DataShape {
  return {
    ...data,
    classes: [],
    teachers: [],
    attendance: {},
    schedule: [],
    schedulePeriods: data.schedulePeriods || {},
    exams: [],
    meetings: [],
    visits: [],
    // ساختار پنج شورا می‌ماند؛ محتوای نمونه (صورت‌جلسه و اعضا) پاک می‌شود
    councils: (data.councils || []).map((c) => ({ ...c, members: '', memberIds: [], studentMemberIds: [], sessions: [] })),
    events: [],
    documents: [],
    contributions: [],
    receipts: [],
    payments: [],
    finance: [],
    plans: [],
    classVisits: [],
  };
}
