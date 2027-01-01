/**
 * نگاشت hue → فایل تصویرسازی (require باید حرفی/ثابت باشد تا Metro باندل کند).
 * ساخت فایل‌ها: `python3 scripts/hero-web-assets.py`
 */
export const HERO_IMAGES: { light: Record<number, unknown>; dark: Record<number, unknown> } = {
  light: {
    27: require('../assets/hero-web/hero-amber-light.webp'),
    145: require('../assets/hero-web/hero-green-light.webp'),
    183: require('../assets/hero-web/hero-teal-light.webp'),
    221: require('../assets/hero-web/hero-blue-light.webp'),
    295: require('../assets/hero-web/hero-magenta-light.webp'),
    319: require('../assets/hero-web/hero-plum-light.webp'),
    339: require('../assets/hero-web/hero-rose-light.webp'),
  },
  dark: {
    27: require('../assets/hero-web/hero-amber-dark.webp'),
    145: require('../assets/hero-web/hero-green-dark.webp'),
    183: require('../assets/hero-web/hero-teal-dark.webp'),
    221: require('../assets/hero-web/hero-blue-dark.webp'),
    295: require('../assets/hero-web/hero-magenta-dark.webp'),
    319: require('../assets/hero-web/hero-plum-dark.webp'),
    339: require('../assets/hero-web/hero-rose-dark.webp'),
  },
};
