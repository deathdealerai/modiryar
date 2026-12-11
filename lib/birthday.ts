// تولدها — استخراج روز و ماه تولد از تاریخ شمسی و پیدا کردن تولدهای یک روز
import { DataShape } from './store';
import { parseKey, shiftKey, toFa } from './persian';

export type BirthdayPerson = {
  id: string;
  name: string;
  kind: 'personnel' | 'student';
  /** نقش یا کلاس، برای نمایش زیر نام */
  extra?: string;
  /** تاریخ تولد کامل */
  birthDate: string;
  /** سن در سال جاری */
  age?: number;
};

/** «1360-5-12» یا «۱۳۶۰/۰۵/۱۲» → «1360-05-12» */
export function normalizeBirthDate(input?: string): string {
  if (!input) return '';
  const latin = String(input).replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
  const parts = latin.split(/[^\d]+/).filter(Boolean);
  if (parts.length < 2) return '';
  const [y, m, d] = parts;
  return `${y}-${String(parseInt(m, 10)).padStart(2, '0')}-${String(parseInt(d, 10)).padStart(2, '0')}`;
}

/** روز و ماه تولد */
export function monthDayOf(birthDate?: string): { m: number; d: number } | null {
  const norm = normalizeBirthDate(birthDate);
  if (!norm) return null;
  const [, m, d] = parseKey(norm);
  if (!m || !d) return null;
  return { m, d };
}

const sameMonthDay = (birthDate: string | undefined, dateKey: string) => {
  const md = monthDayOf(birthDate);
  if (!md) return null;
  const [, m, d] = parseKey(dateKey);
  return md.m === m && md.d === d;
};

/**
 * فهرست تولدهای یک روز مشخص (کلید شمسی)
 * — به‌طور پیش‌فرض فقط پرسنل؛ تولد دانش‌آموزان یادآوری/نمایش داده نمی‌شود.
 */
export function birthdaysOn(data: DataShape, dateKey: string, opts: { includeStudents?: boolean } = {}): BirthdayPerson[] {
  const out: BirthdayPerson[] = [];
  const [, y] = parseKey(dateKey);

  data.teachers.forEach((t) => {
    if (!sameMonthDay(t.birthDate, dateKey)) return;
    const [, by] = parseKey(normalizeBirthDate(t.birthDate));
    out.push({
      id: t.id,
      name: t.name,
      kind: 'personnel',
      extra: t.role === 'manager' ? 'مدیر مدرسه' : t.subject || 'پرسنل مدرسه',
      birthDate: normalizeBirthDate(t.birthDate),
      age: by && y ? y - by : undefined,
    });
  });

  if (!opts.includeStudents) return out;

  data.classes.forEach((c) => {
    c.students.forEach((s) => {
      if (!sameMonthDay(s.birthDate, dateKey)) return;
      const [, by] = parseKey(normalizeBirthDate(s.birthDate));
      out.push({
        id: s.id,
        name: s.name,
        kind: 'student',
        extra: c.name,
        birthDate: normalizeBirthDate(s.birthDate),
        age: by && y ? y - by : undefined,
      });
    });
  });

  return out;
}

/** تولدهای n روز آینده (برای بخش «تولدهای پیشِ رو») */
export function upcomingBirthdays(data: DataShape, fromKey: string, days = 30, opts: { includeStudents?: boolean } = {}): { dateKey: string; people: BirthdayPerson[] }[] {
  const list: { dateKey: string; people: BirthdayPerson[] }[] = [];
  for (let i = 1; i <= days; i++) {
    const key = shiftKey(fromKey, i);
    const people = birthdaysOn(data, key, opts);
    if (people.length) list.push({ dateKey: key, people });
  }
  return list;
}

export const ageLabel = (age?: number) => (age && age > 0 ? `${toFa(age)} ساله` : '');
