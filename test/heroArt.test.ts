/**
 * آزمون نگاشت تم → نسخهٔ رنگی تصویرسازی داشبورد.
 * اجرا: npx tsx test/heroArt.test.ts
 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { hueOf, heroHueFor, heroVariantName, HERO_HUES } from '../lib/heroArt';
import {
  lightTheme, darkTheme, femaleLightTheme, femaleDarkTheme, blueLightTheme, tealLightTheme,
  roseLightTheme, amberLightTheme, orangeLightTheme, greenLightTheme, slateTealLightTheme, plumLightTheme,
} from '../lib/theme';

const ROOT = path.resolve(__dirname, '..');
let ok = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  assert.deepStrictEqual(got, want, `${label}: انتظار ${String(want)} — دریافت ${String(got)}`);
  ok++;
};

// ۱) hue رنگ‌های شناخته‌شده
eq('hue قرمز', Math.round(hueOf('#FF0000')), 0);
eq('hue سبز', Math.round(hueOf('#00FF00')), 120);
eq('hue آبی', Math.round(hueOf('#0000FF')), 240);
eq('hue فیروزه‌ای برند', Math.round(hueOf('#48797D')), 185);
eq('hue خاکستری', hueOf('#777777'), 0);

// ۲) نگاشت تم‌ها به نسخه‌ها
eq('تم اصلی روشن', heroVariantName(lightTheme), 'hero-teal-light');
eq('تم اصلی تیره', heroVariantName(darkTheme), 'hero-teal-dark');
eq('مدیر خانم', heroVariantName(femaleLightTheme), 'hero-magenta-light');
eq('مدیر خانم تیره', heroVariantName(femaleDarkTheme), 'hero-magenta-dark');
eq('آقای جدی', heroVariantName(blueLightTheme), 'hero-blue-light');
eq('معلم متفکر', heroVariantName(tealLightTheme), 'hero-teal-light');
eq('خانم جدی', heroVariantName(roseLightTheme), 'hero-rose-light');
eq('خانم متفکر', heroVariantName(amberLightTheme), 'hero-amber-light');
eq('نومعلم آقا', heroVariantName(orangeLightTheme), 'hero-amber-light');
eq('معلم مجرب آقا', heroVariantName(greenLightTheme), 'hero-green-light');
eq('نومعلم بانو', heroVariantName(slateTealLightTheme), 'hero-teal-light');
eq('معلم مجرب بانو', heroVariantName(plumLightTheme), 'hero-plum-light');

// ۳) همهٔ ۱۴ فایل موجود و مربعی‌اند
for (const hue of HERO_HUES) {
  for (const mode of ['light', 'dark'] as const) {
    const name = `hero-${({ 27: 'amber', 145: 'green', 183: 'teal', 221: 'blue', 295: 'magenta', 319: 'plum', 339: 'rose' } as const)[hue]}-${mode}.png`;
    const p = path.join(ROOT, 'assets', 'hero', name);
    assert.ok(fs.existsSync(p), `فایل گم‌شده: ${name}`);
    const { size } = fs.statSync(p);
    assert.ok(size > 30_000 && size < 300_000, `${name}: حجم غیرمنتظره ${size}`);
    ok++;
  }
}

console.log(`✅ نگاشت تصویرسازی داشبورد — ${ok} بررسی موفق`);
