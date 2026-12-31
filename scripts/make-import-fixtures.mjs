#!/usr/bin/env node
/**
 * ساخت فایل‌های نمونهٔ ورود اطلاعات برای آزمون واقعی مسیر «وارد کردن اطلاعات»:
 *   /tmp/import-164.xlsx   — ۱۶۴ دانش‌آموز (همان تعداد واقعی ۶ سند مدرسه)
 *   /tmp/import-164.csv    — همان داده به‌صورت CSV
 *   /tmp/import-hostile.xlsx — سلول حاوی HTML + ستون‌های __proto__ (آزمون ایمنی)
 *
 * اجرا: node scripts/make-import-fixtures.mjs [/tmp]
 */
import * as XLSX from 'xlsx';
import { writeFileSync } from 'node:fs';

const dir = process.argv[2] || '/tmp';
const CLASSES = [
  ['هفتم ۱', 22], ['هفتم ۲', 25], ['هشتم ۱', 31], ['هشتم ۲', 32], ['نهم ۱', 27], ['نهم ۲', 27],
];
const FIRST = ['علی', 'محمد', 'رضا', 'حسین', 'امیر', 'سعید', 'مهدی', 'ابوالفضل', 'فرداد', 'کیان', 'محسن', 'یاسین'];
const LAST = ['احمدی', 'رضایی', 'کریمی', 'حسینی', 'مرادی', 'صادقی', 'نوری', 'کاظمی', 'شریفی', 'قاسمی', 'اکبری'];

const students = [];
let n = 0;
for (const [cls, count] of CLASSES) {
  for (let i = 0; i < count; i++) {
    n += 1;
    const name = `${FIRST[n % FIRST.length]} ${LAST[(n * 3) % LAST.length]}`;
    const father = FIRST[(n * 5) % FIRST.length];
    students.push({
      'نام و نام خانوادگی': name,
      'نام پدر': father,
      'کد دانش‌آموزی': String(400000 + n),
      'کد ملی': String(1000000000 + n * 7),
      'تلفن همراه': `0912${String(1000000 + n).slice(0, 7)}`,
      'کلاس': cls,
    });
  }
}

const ws = XLSX.utils.json_to_sheet(students);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'دانش‌آموزان');
writeFileSync(`${dir}/import-164.xlsx`, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));

const csv = [Object.keys(students[0]).join(','), ...students.map((s) => Object.values(s).join(','))].join('\n');
writeFileSync(`${dir}/import-164.csv`, '\uFEFF' + csv, 'utf8');

// فایل «مخرب»: HTML در سلول + ستون‌های آلوده‌کننده
const hostile = XLSX.utils.aoa_to_sheet([
  ['نام و نام خانوادگی', 'نام پدر', '__proto__', 'constructor', 'prototype'],
  ['<img src=x onerror="window.__xss=1">', '<script>window.__xss=2</script>', 'polluted', 'polluted', 'polluted'],
  ['دانش‌آموز سالم', 'حسن', 'x', 'x', 'x'],
]);
const hwb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(hwb, hostile, 'x');
writeFileSync(`${dir}/import-hostile.xlsx`, XLSX.write(hwb, { type: 'buffer', bookType: 'xlsx' }));

console.log(`✓ ${dir}/import-164.xlsx (${students.length} ردیف) · import-164.csv · import-hostile.xlsx`);
