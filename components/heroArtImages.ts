/**
 * نگاشت hue → فایل تصویرسازی (require باید حرفی/ثابت باشد تا Metro باندل کند).
 * تصاویر در `assets/hero/` نگه‌داری می‌شوند (روشن و تیره برای هر رنگ).
 */
export const HERO_IMAGES: { light: Record<number, unknown>; dark: Record<number, unknown> } = {
  light: {
    27: require('../assets/hero/hero-amber-light.png'),
    145: require('../assets/hero/hero-green-light.png'),
    183: require('../assets/hero/hero-teal-light.png'),
    221: require('../assets/hero/hero-blue-light.png'),
    295: require('../assets/hero/hero-magenta-light.png'),
    319: require('../assets/hero/hero-plum-light.png'),
    339: require('../assets/hero/hero-rose-light.png'),
  },
  dark: {
    27: require('../assets/hero/hero-amber-dark.png'),
    145: require('../assets/hero/hero-green-dark.png'),
    183: require('../assets/hero/hero-teal-dark.png'),
    221: require('../assets/hero/hero-blue-dark.png'),
    295: require('../assets/hero/hero-magenta-dark.png'),
    319: require('../assets/hero/hero-plum-dark.png'),
    339: require('../assets/hero/hero-rose-dark.png'),
  },
};
