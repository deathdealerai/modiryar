#!/usr/bin/env node
/**
 * مدیریار — «یک نسخه برای همهٔ سکوها»
 *
 * هر پلتفرم فایل نسخهٔ خودش را دارد؛ اگر دستی عوض شوند از هم جدا می‌افتند
 * (همین اتفاق در ۱٫۳٫۴ افتاد). این اسکریپت همه را با هم می‌نویسد:
 *
 *   app.json           expo.version + android.versionCode + ios.buildNumber
 *   package.json       version (وب/تست‌ها)
 *   lib/updates.ts     APP_VERSION («مرجع واحد» در کد)
 *   web/version.json   version + versionCode + notes (خوراک به‌روزرسانی وب)
 *   desktop/package.json  version (نسخهٔ ویندوز)
 *
 * استفاده:
 *   node scripts/set-version.mjs 1.3.6
 *   node scripts/set-version.mjs 1.3.6 --code=10306 --notes="…"
 *   node scripts/set-version.mjs --check      # فقط بررسی هم‌گامی (خروج ۱ اگر جدا باشد)
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const p = (f) => resolve(ROOT, f);
const readJSON = (f) => JSON.parse(readFileSync(p(f), 'utf-8'));
const writeJSON = (f, o) => writeFileSync(p(f), JSON.stringify(o, null, 2) + '\n');

const args = process.argv.slice(2);
const check = args.includes('--check');
const notesArg = (args.find((a) => a.startsWith('--notes=')) || '').slice('--notes='.length);
const codeArg = (args.find((a) => a.startsWith('--code=')) || '').slice('--code='.length);
const version = (args.find((a) => !a.startsWith('--')) || '').trim();

const parseVersion = (v) => {
  const m = String(v || '').match(/^(\d+)\.(\d+)\.(\d+)$/);
  return m ? { major: +m[1], minor: +m[2], patch: +m[3] } : null;
};

/** versionCode از نسخه ساخته می‌شود: 1.3.6 → 10306 (چندرقمی هم: 2.0.0 → 20000) */
export const codeFor = (v) => {
  const s = parseVersion(v);
  if (!s) return null;
  return s.major * 10000 + s.minor * 100 + s.patch;
};

if (check) {
  const app = readJSON('app.json').expo;
  const pkg = readJSON('package.json');
  const feed = readJSON('web/version.json');
  const desk = existsSync(p('desktop/package.json')) ? readJSON('desktop/package.json') : { version: app.version };
  const upd = readFileSync(p('lib/updates.ts'), 'utf-8');
  const swSrc = readFileSync(p('web/sw.js'), 'utf-8');
  const swVersion = (swSrc.match(/const VERSION\s*=\s*'([^']+)'/) || [])[1] || '';
  const code = String(app.android?.versionCode ?? '');
  const rows = [
    ['app.json', app.version],
    ['package.json', pkg.version],
    ['lib/updates.ts', (upd.match(/APP_VERSION\s*=\s*'([^']+)'/) || [])[1]],
    ['web/version.json', feed.version],
    ['desktop/package.json', desk.version],
    ['web/version.json#versionCode', String(feed.versionCode)],
    ['app.json#versionCode', code],
    ['web/sw.js', swVersion === `modiryar-v${codeFor(app.version)}` ? app.version : swVersion],
  ];
  const bad = rows.filter(([, v]) => v !== app.version && !String(v).endsWith(code));
  const codeOk = String(code) === String(codeFor(app.version));
  console.log(`نسخهٔ مرجع: ${app.version} · versionCode: ${code}`);
  rows.forEach(([f, v]) => console.log(`  ${v === app.version ? '✓' : (String(v) === code && f.includes('versionCode') ? '✓' : '✗')} ${f}: ${v}`));
  console.log(`  ${codeOk ? '✓' : '✗'} versionCode = ${codeFor(app.version)} (قاعدهٔ ۱٫۳٫۶ → ۱۰۳۰۶)`);
  const ok = bad.length === 0 && codeOk && String(feed.versionCode) === String(code);
  if (!ok) {
    console.error('✗ نسخه‌ها هم‌گام نیستند. اجرا کن: node scripts/set-version.mjs ' + (app.version || 'X.Y.Z'));
    process.exit(1);
  }
  if (!existsSync(p(`apk/RELEASE-NOTES-${app.version}.md`))) {
    console.warn(`⚠ apk/RELEASE-NOTES-${app.version}.md نیست؛ صفحهٔ ریلیز گیت‌هاب بدون توضیح منتشر می‌شود.`);
  }
  console.log('✓ همهٔ سکوها یک نسخه دارند.');
  process.exit(0);
}

if (!parseVersion(version)) {
  console.error('✗ نسخه را به شکل X.Y.Z بده؛ نمونه: node scripts/set-version.mjs 1.3.6');
  process.exit(1);
}
const code = Number(codeArg || codeFor(version));

// app.json — نسخه، versionCode اندروید، buildNumber آی‌اواس
const app = readJSON('app.json');
app.expo.version = version;
app.expo.android = { ...(app.expo.android || {}), versionCode: code };
app.expo.ios = { ...(app.expo.ios || {}), buildNumber: String(code) };
writeJSON('app.json', app);

// package.json
const pkg = readJSON('package.json');
pkg.version = version;
writeJSON('package.json', pkg);

// lib/updates.ts — فقط همان خط APP_VERSION
const updPath = p('lib/updates.ts');
const upd = readFileSync(updPath, 'utf-8');
writeFileSync(updPath, upd.replace(/(APP_VERSION\s*=\s*')[^']+(')/, `$1${version}$2`));

// web/version.json — خوراک به‌روزرسانی وب
const feedPath = p('web/version.json');
const feed = existsSync(feedPath) ? JSON.parse(readFileSync(feedPath, 'utf-8')) : {};
feed.version = version;
feed.versionCode = code;
if (notesArg) feed.notes = notesArg;
if (!feed.url) feed.url = 'https://modiryar-app.vercel.app/';
writeJSON('web/version.json', feed);

// apk/RELEASE-NOTES-X.Y.Z.md — بدنهٔ ریلیز گیت‌هاب از همین فایل خوانده می‌شود؛
// اگر نباشد، ریلیز با توضیح خالی منتشر می‌شود (اتفاقی که در ۱٫۳٫۹ افتاد).
const notesPath = p(`apk/RELEASE-NOTES-${version}.md`);
if (!existsSync(notesPath)) {
  const template = `# مدیریار ${version} — تغییرهای این نسخه\n\n**نسخه:** ${version} (versionCode ${code}) · **تاریخ:** (تاریخ را پر کنید)\n\n` +
    `<!-- این فایل بدنهٔ صفحهٔ ریلیز گیت‌هاب است. پیش از انتشار، بخش‌ها را پر کنید. -->\n\n` +
    `## ۱) …\n\n## ۲) …\n\n## نصب و ارتقا\n\n- **اندروید:** همین فایل APK روی نسخهٔ قبل بدون حذف نصب می‌شود.\n- **ویندوز:** نصب‌کنندهٔ همین نسخه.\n- **وب:** نسخهٔ Vercel خودکار به‌روز می‌شود.\n`;
  writeFileSync(notesPath, template);
  console.log(`⚠ یادداشت انتشار ساخته شد و باید پر شود: apk/RELEASE-NOTES-${version}.md`);
}

// web/sw.js — نام کش سرویس‌ورکر باید با هر انتشار عوض شود تا کش کهنه پاک شود
const swPath = p('web/sw.js');
if (existsSync(swPath)) {
  const sw = readFileSync(swPath, 'utf-8');
  writeFileSync(swPath, sw.replace(/(const VERSION\s*=\s*')[^']+(')/, `$1modiryar-v${code}$2`));
}

// desktop/package.json — نسخهٔ ویندوز
if (existsSync(p('desktop/package.json'))) {
  const desk = readJSON('desktop/package.json');
  desk.version = version;
  writeJSON('desktop/package.json', desk);
}

console.log(`✓ نسخهٔ ${version} (versionCode ${code}) در فایل‌ها نوشته شد:`);
console.log('  app.json · package.json · lib/updates.ts · web/version.json · web/sw.js · desktop/package.json');
