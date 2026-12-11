import { ClassVisit, VisitScale, VisitExtraItem } from './store';
import { toFa } from './persian';

/** مقیاس پنج‌گانهٔ ارزیابی بازدید کلاس */
export const VISIT_SCALE: { label: string; color: string; bg: string }[] = [
  { label: 'عالی', color: '#0B6B3A', bg: '#E7F7EE' },
  { label: 'خوب', color: '#1D4ED8', bg: '#E8EFFC' },
  { label: 'متوسط', color: '#B45309', bg: '#FEF3E2' },
  { label: 'ضعیف', color: '#C2410C', bg: '#FDEDE7' },
  { label: 'نیازمند تذکر', color: '#B42318', bg: '#FDECEC' },
];

/** موارد پیش‌فرض بازدید (قابل افزودن مورد دلخواه) */
export const DEFAULT_VISIT_ITEMS: VisitExtraItem[] = [
  { id: 'v1', label: 'انجام حضور و غیاب' },
  { id: 'v2', label: 'چینش منظم صندلی‌ها' },
  { id: 'v3', label: 'پوشش مناسب دبیر' },
  { id: 'v4', label: 'استفاده از روش‌های تدریس متنوع' },
  { id: 'v5', label: 'استفاده از ابزارها و فناوری آموزشی' },
  { id: 'v6', label: 'جلب توجه و جذب دانش‌آموزان' },
  { id: 'v7', label: 'انجام ارزشیابی آغازین' },
  { id: 'v8', label: 'بررسی تکالیف جلسهٔ گذشته' },
  { id: 'v9', label: 'مدیریت زمان کلاس' },
  { id: 'v10', label: 'ارزیابی تکوینی و پایانی' },
  { id: 'v11', label: 'ارائهٔ تکلیف مناسب' },
];

/** فهرست کامل موارد یک بازدید: پیش‌فرض + موارد اضافه‌شده */
export function visitItemsOf(v: ClassVisit): VisitExtraItem[] {
  return [...DEFAULT_VISIT_ITEMS, ...(v.customItems || [])];
}

/** میانگین امتیازها به مقیاس ۰..۴ */
export function visitAverage(v: ClassVisit): number {
  const vals: number[] = Object.values(v.ratings || {}).map((x) => Number(x));
  if (!vals.length) return 0;
  return vals.reduce((a: number, b: number) => a + b, 0) / vals.length;
}

export function visitAverageLabel(v: ClassVisit): string {
  const avg = visitAverage(v);
  if (!avg) return '—';
  const idx = Math.min(4, Math.max(0, Math.round(avg)));
  return VISIT_SCALE[idx].label;
}

export function visitAverageColor(v: ClassVisit): string {
  const avg = visitAverage(v);
  if (!avg) return '#667085';
  const idx = Math.min(4, Math.max(0, Math.round(avg)));
  return VISIT_SCALE[idx].color;
}

/** متن آمادهٔ اشتراک‌گذاری گزارش بازدید */
export function visitText(v: ClassVisit, school?: string): string {
  const items = visitItemsOf(v);
  const rated = items.filter((it) => v.ratings?.[it.id] !== undefined);
  const lines: string[] = [
    'گزارش بازدید از کلاس',
    school ? `مدرسه: ${school}` : '',
    `تاریخ بازدید: ${toFa(v.dateKey)}`,
    `کلاس: ${v.className}`,
    `دبیر مربوطه: ${v.teacherName || '—'}`,
    rated.length ? `\nارزیابی موارد (${toFa(rated.length)} مورد):` : '',
    ...rated.map((it) => {
      const sc = VISIT_SCALE[v.ratings[it.id]];
      return `• ${it.label}: ${sc.label}`;
    }),
    v.strengths?.trim() ? `\nنقاط قوت و کارهای خلاقانه:\n${v.strengths.trim()}` : '',
    v.improvements?.trim() ? `\nاین موارد اصلاح شود:\n${v.improvements.trim()}` : '',
    '',
    'مدیریار — دستیار هوشمند مدیریت مدرسه',
  ];
  return lines.filter((l) => l !== '' || true).join('\n').replace(/\n{3,}/g, '\n\n');
}
