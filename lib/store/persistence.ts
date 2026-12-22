/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * کلیدها و عملیات پایهٔ ذخیره‌سازی بخش‌بخشی.
 * هر بخش داده کلید جدا دارد تا یک بخش بزرگ، ذخیرهٔ بقیه را گروگان نگیرد.
 */
import { loadJSON, loadRaw, saveJSONStrict, saveJSON } from '../storage';
import type { DataShape } from '../model/types';

const DATA_PREFIX = 'modiryar.v3.';
const LEGACY_KEY = 'modiryar.data.v2';
const THEME_KEY = 'modiryar.theme.v1';
/** کلیدهایی که جدا ذخیره می‌شوند (بقیهٔ کلیدهای DataShape خودکار پوشش داده می‌شوند) */
const SECTION_KEYS = [
  'classes', 'teachers', 'attendance', 'schedule', 'schedulePeriods', 'academicYears', 'academicYear',
  'exams', 'meetings', 'visits', 'councils', 'events', 'links', 'sms', 'documents',
  'checklists', 'contributions', 'finance', 'incomeCategories', 'expenseCategories',
  'receipts', 'payments', 'calendarSettings', 'classVisits', 'plans', 'moduleOrder', 'profile',
  'checklistDays', 'sampleIds', 'followups',
] as const;

const sectionKey = (k: string) => DATA_PREFIX + k;

export { DATA_PREFIX, LEGACY_KEY, THEME_KEY, SECTION_KEYS, sectionKey };

/** خواندن همهٔ بخش‌ها؛ فقط بخش‌هایی که واقعاً ذخیره شده‌اند برمی‌گردند */
export async function loadStoredSections(): Promise<Record<string, unknown>> {
  const pairs = await Promise.all(
    SECTION_KEYS.map(async (k) => [k, await loadJSON<any>(sectionKey(k), undefined)] as const),
  );
  const loaded: Record<string, unknown> = {};
  pairs.forEach(([k, v]) => {
    if (v !== undefined) loaded[k] = v;
  });
  return loaded;
}

/** آیا کاربر هیچ بخش ذخیره‌شده‌ای دارد؟ */
export const hasStoredSections = (loaded: Record<string, unknown>): boolean => Object.keys(loaded).length > 0;
/** بخش‌بندی بدون یک بخش الزامی، مهاجرت ناقص محسوب می‌شود تا blob قدیمی دوباره خوانده شود. */
export const hasCompleteStoredSections = (loaded: Record<string, unknown>): boolean =>
  SECTION_KEYS.every((k) => Object.prototype.hasOwnProperty.call(loaded, k));

/**
 * «هستهٔ» داده — اگر همین‌ها باشند، کاربر داده دارد و نباید بازنویسی شود.
 * تجربهٔ تلخ: نبودِ یک بخش اختیاری (مثل checklistDays) باعث می‌شد برنامه
 * ذخیره‌سازی را ناقص بداند و **هر بار** دادهٔ نمونه را روی کار کاربر بنویسد.
 */
export const CRITICAL_SECTIONS = ['classes', 'teachers', 'profile'] as const;
export const hasCriticalStoredSections = (loaded: Record<string, unknown>): boolean =>
  CRITICAL_SECTIONS.every((k) => Object.prototype.hasOwnProperty.call(loaded, k));

/** خواندن دادهٔ نسخهٔ قدیمی (یک blob بزرگ) */
export async function loadLegacyBlob(): Promise<string | null> {
  return loadRaw(LEGACY_KEY);
}

/** نوشتن همهٔ بخش‌ها (مهاجرت و نصب تازه) */
export async function writeAllSections(data: DataShape): Promise<void> {
  await Promise.all(SECTION_KEYS.map((k) => saveJSONStrict(sectionKey(k), (data as any)[k])));
}

/** نوشتن بی‌درنگ همهٔ بخش‌ها (بازنشانی) */
export function writeAllSectionsNow(data: DataShape): void {
  SECTION_KEYS.forEach((k) => void saveJSON(sectionKey(k), (data as any)[k], 0));
}

/** نوشتن فقط بخش‌هایی که تغییر کرده‌اند */
export function writeChangedSections(prev: DataShape, next: DataShape): void {
  SECTION_KEYS.forEach((k) => {
    if ((next as any)[k] !== (prev as any)[k]) void saveJSON(sectionKey(k), (next as any)[k]);
  });
}
