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
import { mergeSection } from '../domain/mergeSection';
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

/**
 * آخرین نسخه‌ای که «این زبانه» از هر بخش دیده است (رشتهٔ JSON).
 * برای تشخیص «دیگری داده را عوض کرده» پیش از نوشتن استفاده می‌شود.
 */
const seen = new Map<string, string>();

/** شنوندهٔ ادغام: وقتی نسخهٔ زبانهٔ دیگر با این زبانه ادغام شد، وضعیت هم به‌روز شود */
type SectionMergeListener = (section: string, value: unknown) => void;
const mergeListeners = new Set<SectionMergeListener>();
export function onSectionMerge(fn: SectionMergeListener): () => void {
  mergeListeners.add(fn);
  return () => mergeListeners.delete(fn);
}
function emitMerge(section: string, value: unknown) {
  mergeListeners.forEach((fn) => {
    try { fn(section, value); } catch { /* شنوندهٔ خراب بقیه را متوقف نکند */ }
  });
}

export { DATA_PREFIX, LEGACY_KEY, THEME_KEY, SECTION_KEYS, sectionKey };

/** خواندن همهٔ بخش‌ها؛ فقط بخش‌هایی که واقعاً ذخیره شده‌اند برمی‌گردند */
export async function loadStoredSections(): Promise<Record<string, unknown>> {
  const pairs = await Promise.all(
    SECTION_KEYS.map(async (k) => [k, await loadJSON<any>(sectionKey(k), undefined)] as const),
  );
  const loaded: Record<string, unknown> = {};
  pairs.forEach(([k, v]) => {
    if (v !== undefined) {
      loaded[k] = v;
      seen.set(k, JSON.stringify(v)); // مبنای مقایسهٔ «تغییر بیرونی»
    }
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
  await Promise.all(SECTION_KEYS.map(async (k) => {
    const ok = await saveJSONStrict(sectionKey(k), (data as any)[k]);
    if (ok) seen.set(k, JSON.stringify((data as any)[k]));
  }));
}

/** نوشتن بی‌درنگ همهٔ بخش‌ها (بازنشانی) */
export function writeAllSectionsNow(data: DataShape): void {
  SECTION_KEYS.forEach((k) => {
    const value = (data as any)[k];
    seen.set(k, JSON.stringify(value));
    void saveJSON(sectionKey(k), value, 0).then((ok) => { if (!ok) seen.delete(k); });
  });
}

/**
 * نوشتن یک بخش با «ادغام امن».
 *
 * ۱) نسخهٔ ذخیره‌شده خوانده می‌شود.
 * ۲) اگر با آخرین نسخهٔ دیده‌شدهٔ این زبانه یکی نبود، یعنی زبانه/پنجرهٔ دیگری
 *    داده را عوض کرده است ⇒ به‌جای بازنویسی، دو نسخه ادغام می‌شوند تا هیچ
 *    رکوردی از بین نرود و نتیجه به همین زبانه هم گزارش می‌شود.
 */
async function writeSectionSafely(k: string, value: unknown): Promise<boolean> {
  const key = sectionKey(k);
  const incoming = JSON.stringify(value);
  let stored: string | null = null;
  try { stored = await loadRaw(key); } catch { stored = null; }
  const lastSeen = seen.get(k);
  const changedElsewhere = stored != null && lastSeen != null && stored !== lastSeen && stored !== incoming;
  if (changedElsewhere) {
    let merged: unknown = value;
    try { merged = mergeSection(JSON.parse(stored as string), value); } catch { merged = value; }
    const ok = await saveJSONStrict(key, merged);
    if (ok) {
      seen.set(k, JSON.stringify(merged));
      emitMerge(k, merged);
    }
    return ok;
  }
  const ok = await saveJSONStrict(key, value);
  if (ok) seen.set(k, incoming);
  return ok;
}

/** نوشتن‌های معلقِ بخش‌ها (با تأخیر، برای ادغام درخواست‌های پیاپی) */
const pendingSections = new Map<string, { value: unknown; timer: ReturnType<typeof setTimeout> }>();

function scheduleSectionWrite(k: string, value: unknown, delayMs = 350): void {
  const prev = pendingSections.get(k);
  if (prev) clearTimeout(prev.timer);
  const timer = setTimeout(() => {
    pendingSections.delete(k);
    void writeSectionSafely(k, value);
  }, delayMs);
  pendingSections.set(k, { value, timer });
}

/** انجام فوری همهٔ نوشتن‌های معلق (هنگام پس‌زمینه‌شدن یا بستن زبانه) */
export async function flushSectionWrites(): Promise<void> {
  const entries = [...pendingSections.entries()];
  pendingSections.clear();
  await Promise.all(entries.map(([k, item]) => {
    clearTimeout(item.timer);
    return writeSectionSafely(k, item.value);
  }));
}

/** نوشتن فقط بخش‌هایی که تغییر کرده‌اند */
export function writeChangedSections(prev: DataShape, next: DataShape): void {
  SECTION_KEYS.forEach((k) => {
    if ((next as any)[k] !== (prev as any)[k]) scheduleSectionWrite(k, (next as any)[k]);
  });
}
