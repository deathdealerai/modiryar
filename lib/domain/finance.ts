/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق تجاری «امور مالی» — جدا از رابط کاربری و کاملاً خالص.
 *
 * همهٔ این توابع فقط داده می‌گیرند و داده برمی‌گردانند؛ هیچ وابستگی به
 * React، ذخیره‌سازی یا پلتفرم ندارند و در test/run.ts تست می‌شوند.
 * خروجی‌ها عیناً برابر محاسبات قبلیِ داخل صفحهٔ مالی است.
 */
import type { Contribution, FinanceEntry, MoneyCategory, Payment, Receipt } from '../model/types';

export type FinanceKind = 'income' | 'expense';

/** سند مالی یکپارچه (دریافتی و پرداختی هر دو) */
export type FinanceDoc = {
  id: string;
  categoryId: string;
  title: string;
  amount: number;
  dateKey: string;
  note?: string;
  invoiceNo?: string;
  photo?: string;
};

export type FinanceTotals = {
  income: number;
  expense: number;
  balance: number;
  /** جمع مشارکت‌های ثبت‌شده در نسخه‌های قبلی که در دریافتی لحاظ می‌شود */
  legacyContrib: number;
};

export type FinanceTotalsInput = {
  receipts?: Receipt[];
  payments?: Payment[];
  contributions?: Contribution[];
  legacy?: FinanceEntry[];
};

const sumAmounts = (list: { amount: number }[]): number => list.reduce((a, r) => a + r.amount, 0);

/**
 * جمع دریافتی/پرداختی/مانده.
 * ترتیب و نحوهٔ جمع‌زدن دقیقاً مانند نسخهٔ قبل است (ارقام اعشاری و مقادیر
 * منفی هم به همان شکل جمع می‌شوند).
 */
export function financeTotals({ receipts = [], payments = [], contributions = [], legacy = [] }: FinanceTotalsInput): FinanceTotals {
  const legacyContrib = sumAmounts(contributions);
  const legacyIncome = sumAmounts(legacy.filter((f) => f.kind === 'income'));
  const legacyExpense = sumAmounts(legacy.filter((f) => f.kind === 'expense'));
  const income = sumAmounts(receipts) + legacyContrib + legacyIncome;
  const expense = sumAmounts(payments) + legacyExpense;
  return { income, expense, balance: income - expense, legacyContrib };
}

/** جمع مبالغ به تفکیک شناسهٔ دسته‌بندی — یک گذر روی فهرست (به‌جای فیلتر تکراری برای هر دسته) */
export function totalsByCategory(docs: { categoryId: string; amount: number }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of docs) out.set(d.categoryId, (out.get(d.categoryId) ?? 0) + d.amount);
  return out;
}

/** شمارش اسناد به تفکیک شناسهٔ دسته‌بندی — یک گذر روی فهرست */
export function countsByCategory(docs: { categoryId: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of docs) out.set(d.categoryId, (out.get(d.categoryId) ?? 0) + 1);
  return out;
}

/** مرتب‌سازی نزولی بر اساس تاریخ (پایدار، بدون تغییر آرایهٔ ورودی) */
export function sortByDateDesc<T extends { dateKey: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0));
}

/** اسناد یک دستهٔ مشخص، مرتب‌شده از تازه به قدیم */
export function documentsOfCategory(
  kind: FinanceKind,
  categoryId: string,
  receipts: Receipt[],
  payments: Payment[],
): FinanceDoc[] {
  const list: FinanceDoc[] = kind === 'income'
    ? receipts.filter((r) => r.categoryId === categoryId)
    : payments.filter((p) => p.categoryId === categoryId);
  return sortByDateDesc(list);
}

/** آخرین اسناد (دریافتی + پرداختی) برای نمایش خلاصه در خانهٔ مالی */
export function latestDocuments(
  receipts: Receipt[],
  payments: Payment[],
  limit: number,
): { kind: FinanceKind; doc: FinanceDoc }[] {
  const merged: { kind: FinanceKind; doc: FinanceDoc }[] = [
    ...receipts.map((r) => ({ kind: 'income' as FinanceKind, doc: r as FinanceDoc })),
    ...payments.map((p) => ({ kind: 'expense' as FinanceKind, doc: p as FinanceDoc })),
  ];
  return merged
    .sort((a, b) => (a.doc.dateKey < b.doc.dateKey ? 1 : a.doc.dateKey > b.doc.dateKey ? -1 : 0))
    .slice(0, limit);
}

/** حذف یک دسته همراه با همهٔ اسنادِ آن دسته (همان رفتار دکمهٔ حذف دسته) */
export function removeCategory(withDocs: { receipts: Receipt[]; payments: Payment[] }, kind: FinanceKind, categoryId: string) {
  return kind === 'income'
    ? { receipts: withDocs.receipts.filter((r) => r.categoryId !== categoryId), payments: withDocs.payments }
    : { receipts: withDocs.receipts, payments: withDocs.payments.filter((p) => p.categoryId !== categoryId) };
}

/** جابه‌جایی ترتیب دسته‌ها بر اساس فهرست شناسه‌های جدید (شناسه‌های ناشناخته نادیده گرفته می‌شوند) */
export function reorderCategories(categories: MoneyCategory[], orderedIds: string[]): MoneyCategory[] {
  const map = new Map(categories.map((c) => [c.id, c]));
  return orderedIds.map((id) => map.get(id)).filter(Boolean) as MoneyCategory[];
}
