#!/usr/bin/env node
/**
 * وصلهٔ سازگاری pdf.js ۴ با Hermes (اندروید/iOS)
 *
 * مشکل واقعی: pdf.js ۴ در مسیر «fake worker» این خط را دارد
 *     var worker = await import(/*webpackIgnore: true*☨/this.workerSrc);
 * و hermesc هنگام تولید بایت‌کد با خطای «Invalid expression encountered»
 * متوقف می‌شود (import با عبارت غیررشته‌ای). در برنامه ما worker همیشه از راه
 * globalThis.pdfjsWorker تأمین می‌شود (pdfx.ts و pdfx.web.ts)، پس این مسیر
 * هرگز اجرا نمی‌شود؛ اما باید از نظر نحوی حذف شود تا بستهٔ بومی ساخته شود.
 *
 * اجرا خودکار: postinstall (و پیش از هر build بومی هم بی‌ضرر است).
 * idempotent است: بار دوم کاری نمی‌کند.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'node_modules/pdfjs-dist/legacy/build/pdf.mjs';
const NEEDLE = /await import\((\/\*[^*]*\*\/)?this\.workerSrc\)/;
const REPLACEMENT = 'Promise.reject(new Error("pdfjs-worker-unavailable"))';
const MARK = 'pdfjs-worker-unavailable';

if (!existsSync(FILE)) {
  console.log('· pdfjs-dist نصب نیست؛ وصله لازم نبود.');
  process.exit(0);
}
const src = readFileSync(FILE, 'utf-8');
if (src.includes(MARK)) {
  console.log('✓ pdf.js از قبل وصله شده است.');
  process.exit(0);
}
if (!NEEDLE.test(src)) {
  console.log('· الگوی fake worker در این نسخهٔ pdf.js نبود؛ وصله‌ای اعمال نشد.');
  process.exit(0);
}
writeFileSync(FILE, src.replace(NEEDLE, REPLACEMENT));
console.log('✓ pdf.js برای Hermes وصله شد (dynamic import غیررشته‌ای حذف شد).');
