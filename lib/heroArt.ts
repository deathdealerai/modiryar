/**
 * انتخاب نسخهٔ رنگی تصویرسازی داشبورد بر اساس تم/آواتار.
 *
 * هر آواتار یک تم رنگی دارد (lib/theme.ts). تصویرسازی مدرسه ۷ نسخه در دو حالت
 * روشن/تیره دارد (ساخت: `python3 tools/recolor-hero.py`) و این‌جا از روی hue رنگ
 * اصلیِ تم، نزدیک‌ترین نسخه انتخاب می‌شود.
 */
import type { Theme } from './theme';

/** hueهای موجود در `assets/hero/` */
export const HERO_HUES = [27, 145, 183, 221, 295, 319, 339] as const;
export type HeroHue = (typeof HERO_HUES)[number];

/** hue رنگ هگز (۰–۳۶۰) */
export function hueOf(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

/** نزدیک‌ترین hue موجود به رنگ اصلی تم */
export function heroHueFor(theme: Theme): HeroHue {
  const h = hueOf(theme.primary);
  let best: HeroHue = HERO_HUES[0];
  let bestD = Infinity;
  for (const cand of HERO_HUES) {
    const raw = Math.abs(h - cand);
    const dist = Math.min(raw, 360 - raw);
    if (dist < bestD) {
      bestD = dist;
      best = cand;
    }
  }
  return best;
}

/** نام نسخه — برای تست و پیام خطا */
export function heroVariantName(theme: Theme): string {
  const names: Record<HeroHue, string> = { 27: 'amber', 145: 'green', 183: 'teal', 221: 'blue', 295: 'magenta', 319: 'plum', 339: 'rose' };
  return `hero-${names[heroHueFor(theme)]}-${theme.dark ? 'dark' : 'light'}`;
}
