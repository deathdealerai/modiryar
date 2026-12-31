/**
 * ادغام فهرست دانش‌آموزان واردشده از سند (PDF دفتر آمار / کاربرگ دبیر، اکسل، CSV)
 * با دانش‌آموزان فعلی کلاس.
 *
 * قواعد پذیرش کاربر (۱٫۳٫۵):
 *  • هویت: «کد دانش‌آموزی» ← «تلفن اولیا» ← «نام + نام خانوادگی + نام پدر».
 *  • **نام پدر شرط تکراری‌بودن است:** دو نفر با نام و نام خانوادگی یکسان ولی
 *    نام پدر متفاوت، دو دانش‌آموز مجزا هستند و هرگز ادغام نمی‌شوند.
 *  • اگر سندِ تازه مشخصات دیگری را متفاوت داشت، **مشخصات به‌روز می‌شود**
 *    (نام، تلفن اولیا، تاریخ تولد) و پیام «… دانش‌آموز به‌روز شد» نشان داده می‌شود.
 *  • **نام پدر و کد دانش‌آموزی هرگز با فایل جدید بازنویسی نمی‌شوند.**
 *  • افزودن سند تکراری، دانش‌آموز تکراری نمی‌سازد.
 */

export type ImportRow = {
  name: string;
  firstName?: string;
  lastName?: string;
  fatherName?: string;
  parentPhone?: string;
  nationalId?: string;
  birthDate?: string;
  className?: string;
};

export type ImportableStudent = {
  id: string;
  name: string;
  fatherName?: string;
  parentPhone?: string;
  nationalId?: string;
  birthDate?: string;
};

/** فیلدهایی که فایل تازه می‌تواند به‌روزشان کند (نام پدر و کد دانش‌آموزی نه) */
export type StudentPatch = Partial<
  Pick<ImportableStudent, 'name' | 'parentPhone' | 'birthDate'>
>;

export type UpdatableField = keyof StudentPatch;

export type MergeResult<S extends ImportableStudent> = {
  /** دانش‌آموزان تازه که باید به کلاس افزوده شوند */
  added: S[];
  /** به‌روزرسانی دانش‌آموزان موجود: شناسه + فیلدهای تغییرکرده */
  updates: { id: string; patch: StudentPatch; fields: UpdatableField[]; name: string }[];
  /** ردیف‌هایی که دانش‌آموز موجود بودند و تغییری نداشتند */
  unchanged: number;
  /** تعداد ردیف‌هایی که دانش‌آموز موجود شناخته شدند (به‌روزشده + بی‌تغییر) */
  duplicates: number;
  /** وضعیت هر ردیف ورودی به همان ترتیب */
  statuses: ('new' | 'updated' | 'duplicate')[];
};

/** یکسان‌سازی نویسه‌های فارسی/عربی، اعداد و فاصله‌ها */
export function normalizePerson(s?: string): string {
  return String(s || '')
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ئ]/g, 'ی')
    .replace(/[ؤ]/g, 'و')
    .replace(/[ة]/g, 'ه')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, '')
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const normalizeDigits = (s?: string): string => {
  const t = normalizePerson(String(s || '')).replace(/[\s\-()]/g, '');
  return /^\d+$/.test(t) ? t : '';
};

export type IdentityKey = { key: string; kind: 'nid' | 'name' | 'nf' };

/**
 * کلیدهای هویتی یک دانش‌آموز.
 * `nf` = نام + نام پدر (کلید اصلی نام‌محور) · `name` = نام تنها (کلید ضعیف،
 * فقط وقتی یکی از دو طرف نام پدر ندارد استفاده می‌شود).
 * شمارهٔ تلفن عمداً کلید هویت نیست: دو هم‌کلاس می‌توانند شمارهٔ یک ولیّ را
 * داشته باشند و نباید ادغام شوند..
 */
export function identityKeys(s: ImportRow | ImportableStudent): IdentityKey[] {
  const keys: IdentityKey[] = [];
  const nid = normalizeDigits(s.nationalId);
  if (nid.length >= 6) keys.push({ key: `nid:${nid}`, kind: 'nid' });
  const name = normalizePerson(s.name);
  if (name.length >= 2) {
    const father = normalizePerson(s.fatherName);
    if (father) keys.push({ key: `nf:${name}|${father}`, kind: 'nf' });
    keys.push({ key: `name:${name}`, kind: 'name' });
  }
  return keys;
}

const isBlank = (v?: string) => !String(v ?? '').trim();

/** آیا اختلاف «نام پدر» نشانهٔ دو نفر متفاوت است؟ (هر دو پر و ناهمسان) */
export function fatherDiffers(a?: string, b?: string): boolean {
  const fa = normalizePerson(a);
  const fb = normalizePerson(b);
  return !!fa && !!fb && fa !== fb;
}

/** تفاوت فیلدهای قابل به‌روزرسانی را پیدا می‌کند (نام پدر و کد دانش‌آموزی هرگز) */
function computePatch(target: ImportableStudent, row: ImportRow): { patch: StudentPatch; fields: UpdatableField[] } {
  const patch: StudentPatch = {};
  const fields: UpdatableField[] = [];
  if (!isBlank(row.name) && normalizePerson(row.name) !== normalizePerson(target.name)) {
    patch.name = row.name.trim();
    fields.push('name');
  }
  if (!isBlank(row.parentPhone) && normalizeDigits(row.parentPhone) !== normalizeDigits(target.parentPhone)) {
    patch.parentPhone = row.parentPhone!.trim();
    fields.push('parentPhone');
  }
  if (!isBlank(row.birthDate) && normalizePerson(row.birthDate) !== normalizePerson(target.birthDate)) {
    patch.birthDate = row.birthDate!.trim();
    fields.push('birthDate');
  }
  return { patch, fields };
}

/**
 * ادغام ردیف‌های سند با دانش‌آموزان فعلی.
 * خروجی: دانش‌آموزان تازه + به‌روزرسانی‌ها + شمار بی‌تغییرها.
 */
export function mergeImportedStudents<S extends ImportableStudent>(
  existing: S[],
  rows: ImportRow[],
  newId: () => string,
): MergeResult<S> {
  const added: S[] = [];
  const updates: MergeResult<S>['updates'] = [];
  const statuses: MergeResult<S>['statuses'] = [];
  const newIds = new Set<string>();
  let unchanged = 0;
  let duplicates = 0;

  const index = new Map<string, S>();
  const remember = (keys: IdentityKey[], student: S) => {
    for (const k of keys) if (!index.has(k.key)) index.set(k.key, student);
  };
  for (const s of existing) remember(identityKeys(s), s);

  const findMatch = (row: ImportRow): S | undefined => {
    const keys = identityKeys(row);
    // ۱) کد دانش‌آموزی  ۲) نام + نام پدر
    //    (کد دانش‌آموزی هرگز با فایل جدید بازنویسی نمی‌شود؛ فقط کلید تطبیق است)
    for (const k of keys) {
      if (k.kind === 'nid' || k.kind === 'nf') {
        const hit = index.get(k.key);
        if (hit) return hit;
      }
    }
    // ۴) نام تنها، به‌شرطی که نام پدر یکی از دو طرف خالی باشد
    //    (اگر هر دو نام پدر دارند و متفاوت‌اند ⇒ دو نفر مجزا)
    const nameKey = keys.find((k) => k.kind === 'name');
    if (nameKey) {
      const hit = index.get(nameKey.key);
      if (hit && !fatherDiffers(hit.fatherName, row.fatherName)) return hit;
    }
    return undefined;
  };

  for (const row of rows) {
    const match = findMatch(row);

    if (!match) {
      const student = {
        id: newId(),
        name: row.name,
        fatherName: row.fatherName,
        parentPhone: row.parentPhone,
        nationalId: row.nationalId,
        birthDate: row.birthDate,
      } as unknown as S;
      added.push(student);
      statuses.push('new');
      newIds.add(student.id);
      remember(identityKeys(row), student);
      continue;
    }

    duplicates += 1;
    const { patch, fields } = computePatch(match, row);
    if (!fields.length) {
      unchanged += 1;
      statuses.push('duplicate');
      remember(identityKeys(row), match);
      continue;
    }
    statuses.push('updated');
    if (newIds.has(match.id)) {
      // دانش‌آموزی که در همین سند ساخته شد: مستقیم به‌روز می‌شود
      Object.assign(match, patch);
      const prior = updates.find((u) => u.id === match.id);
      if (prior) {
        Object.assign(prior.patch, patch);
        prior.fields = Array.from(new Set([...prior.fields, ...fields]));
      } else {
        updates.push({ id: match.id, patch: { ...patch }, fields, name: match.name });
      }
    } else {
      const prior = updates.find((u) => u.id === match.id);
      if (prior) {
        Object.assign(prior.patch, patch);
        prior.fields = Array.from(new Set([...prior.fields, ...fields]));
      } else {
        updates.push({ id: match.id, patch: { ...patch }, fields, name: match.name });
      }
    }
    // کلیدهای تازه (مثلاً کد دانش‌آموزی) برای ردیف‌های بعدی ثبت می‌شوند
    remember(identityKeys(row), match);
  }

  return { added, updates, unchanged, duplicates, statuses };
}

const faNum = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** خلاصهٔ فارسی نتیجهٔ ادغام برای نمایش به کاربر */
export function mergeSummary(result: MergeResult<ImportableStudent>): string {
  const parts: string[] = [];
  if (result.added.length) parts.push(`${faNum(result.added.length)} دانش‌آموز افزوده شد`);
  if (result.updates.length) parts.push(`${faNum(result.updates.length)} دانش‌آموز به‌روز شد`);
  if (result.unchanged) parts.push(`${faNum(result.unchanged)} دانش‌آموز بدون تغییر ماند`);
  return parts.length ? parts.join(' · ') : 'تغییری لازم نبود';
}

/** نام فیلدهای به‌روزشده برای نمایش */
export const FIELD_LABEL: Record<UpdatableField, string> = {
  name: 'نام',
  parentPhone: 'تلفن اولیا',
  birthDate: 'تاریخ تولد',
};
