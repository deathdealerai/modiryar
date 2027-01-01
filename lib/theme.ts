/** مقیاس‌های مشترک طراحی — همهٔ کامپوننت‌ها از همین‌ها استفاده می‌کنند */
export const R = { xs: 10, sm: 14, md: 18, lg: 22, xl: 28, pill: 999 };
export const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/** نقش گوشه‌ها (مستقل از اندازهٔ هدف لمس) و نقش‌های نوشتاری، نه بازنویسی همهٔ اندازه‌ها. */
export const radiusFor = { control: R.sm, card: R.lg, sheet: R.xl, badge: R.pill } as const;
export const textRole = {
  body: { size: 15, weight: '400' }, heading: { size: 18, weight: '800' },
  caption: { size: 12, weight: '500' }, prose: { size: 14, weight: '400' },
} as const;

/** گرادیان اصلی برند — در تم تاریک عمیق‌تر تا متن سفید خوانا بماند */
export function primaryGradient(theme: Theme): [string, string] {
  // تم تاریک: جفتِ عمیقِ فیروزه‌ای تا متن سفید روی گرادیان کنتراست کافی داشته باشد (~۴٫۹–۸٫۱:۱)
  return theme.dark ? ['#2F565A', '#48797D'] : [theme.primary, theme.accent];
}

/** سایهٔ نرم یکسان برای همهٔ کارت‌ها */
export function cardShadow(theme: Theme) {
  return theme.dark
    ? { shadowColor: theme.shadow, shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 4 }
    : { shadowColor: theme.shadow, shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 };
}

export type Theme = {
  dark: boolean;
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  subtext: string;
  muted: string;
  border: string;
  primary: string;
  primaryDeep: string;
  primarySoft: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  tabBar: string;
  shadow: string;
};

export const lightTheme: Theme = {
  dark: false,
  bg: '#F6FAFA',
  card: '#FFFFFF',
  cardAlt: '#F1F7F7',
  text: '#0F2427',
  subtext: '#435A5C',
  muted: '#566F71',
  border: '#E9F2F2',
  primary: '#48797D',
  primaryDeep: '#2F565A',
  primarySoft: '#F1F8F8',
  accent: '#507C7F',
  success: '#12863D',
  warning: '#B06005',
  danger: '#CE4145',
  tabBar: '#FFFFFF',
  shadow: '#16393B',
};

export const darkTheme: Theme = {
  dark: true,
  bg: '#0A1416',
  card: '#112022',
  cardAlt: '#16292B',
  text: '#F2F8F8',
  subtext: '#AFC5C6',
  muted: '#93ADAE',
  border: '#1D3032',
  primary: '#8FBCC0',
  primaryDeep: '#48797D',
  primarySoft: '#183032',
  accent: '#A9CDD0',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F2686C',
  tabBar: '#0D1819',
  shadow: '#000000',
};

// تم ارغوانی برای مدیر خانم
export const femaleLightTheme: Theme = {
  dark: false,
  bg: '#FBF3FA',
  card: '#FFFFFF',
  cardAlt: '#FAEEF8',
  text: '#2B1430',
  subtext: '#6B4A6B',
  muted: '#8A5F84',
  border: '#F2E2EF',
  primary: '#A21CAF',
  primaryDeep: '#7A1485',
  primarySoft: '#F7E4F5',
  accent: '#B447B5',
  success: '#12863D',
  warning: '#B06005',
  danger: '#CE4145',
  tabBar: '#FFFFFF',
  shadow: '#3A0F3A',
};

export const femaleDarkTheme: Theme = {
  dark: true,
  bg: '#1A0F1C',
  card: '#271528',
  cardAlt: '#331A33',
  text: '#F7ECF6',
  subtext: '#CDAECC',
  muted: '#B79BB5',
  border: '#3A1F3A',
  primary: '#D946C9',
  primaryDeep: '#A21CAF',
  primarySoft: '#3A1A3A',
  accent: '#E879D8',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F2686C',
  tabBar: '#1E1220',
  shadow: '#000000',
};


/* ------------------------------------------------------------------ */
/* تم‌های شش‌گانه — هر آواتار یک تم رنگی مستقل                          */
/* آواتار سوم هر جنس همان تم فعلی است (سازگاری با ظاهر پیشین)          */
/* ------------------------------------------------------------------ */

/** آقا ۱ — آبی اقیانوسی */
export const blueLightTheme: Theme = {
  dark: false, bg: '#F5F8FE', card: '#FFFFFF', cardAlt: '#EAF1FD', text: '#0F1B33', subtext: '#46536E',
  muted: '#6B7588', border: '#E2E9F6', primary: '#2563EB', primaryDeep: '#1D4ED8', primarySoft: '#EFF4FE',
  accent: '#3371D6', success: '#12863D', warning: '#B06005', danger: '#CE4145', tabBar: '#FFFFFF', shadow: '#0F2A5A',
};
export const blueDarkTheme: Theme = {
  dark: true, bg: '#0B1220', card: '#141E33', cardAlt: '#1B2740', text: '#EEF3FD', subtext: '#B0BED8',
  muted: '#7988A3', border: '#23314C', primary: '#6FA0FF', primaryDeep: '#2F62C9', primarySoft: '#1A2947',
  accent: '#93B7FF', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#101827', shadow: '#000000',
};

/** آقا ۲ — فیروزه‌ای */
export const tealLightTheme: Theme = {
  dark: false, bg: '#F4FAFA', card: '#FFFFFF', cardAlt: '#E8F5F6', text: '#10302F', subtext: '#45605F',
  muted: '#657776', border: '#DCEDEE', primary: '#0E7C86', primaryDeep: '#0B5F67', primarySoft: '#EEF9FA',
  accent: '#0F8089', success: '#12863D', warning: '#B06005', danger: '#CE4145', tabBar: '#FFFFFF', shadow: '#0B3A3D',
};
export const tealDarkTheme: Theme = {
  dark: true, bg: '#081718', card: '#0F2426', cardAlt: '#152F32', text: '#E9F7F7', subtext: '#A9C6C6',
  muted: '#6F8F8F', border: '#1C3A3D', primary: '#37C2CC', primaryDeep: '#177F88', primarySoft: '#123033',
  accent: '#6AD6DE', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#0B1D1F', shadow: '#000000',
};

/** بانو ۱ — سرخابی */
export const roseLightTheme: Theme = {
  dark: false, bg: '#FDF5F7', card: '#FFFFFF', cardAlt: '#FAE9EF', text: '#33101C', subtext: '#6E3F4E',
  muted: '#886C75', border: '#F5DFE6', primary: '#C2255C', primaryDeep: '#9D1B48', primarySoft: '#FDEEF3',
  accent: '#CC3F70', success: '#12863D', warning: '#B06005', danger: '#DC2626', tabBar: '#FFFFFF', shadow: '#4A0F1F',
};
export const roseDarkTheme: Theme = {
  dark: true, bg: '#1A0D12', card: '#2A121A', cardAlt: '#361A24', text: '#FCEFF3', subtext: '#D6AEBB',
  muted: '#9D7B86', border: '#43202B', primary: '#F2688F', primaryDeep: '#B7305A', primarySoft: '#3A1A24',
  accent: '#FB93AE', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1E1015', shadow: '#000000',
};

/** بانو ۲ — کهربایی */
export const amberLightTheme: Theme = {
  dark: false, bg: '#FDF9F2', card: '#FFFFFF', cardAlt: '#FAF0E1', text: '#33220C', subtext: '#6B5133',
  muted: '#7E7464', border: '#F3E7D3', primary: '#B45309', primaryDeep: '#92400E', primarySoft: '#FEF5E7',
  accent: '#B06005', success: '#12863D', warning: '#B45309', danger: '#CE4145', tabBar: '#FFFFFF', shadow: '#4A2C07',
};
export const amberDarkTheme: Theme = {
  dark: true, bg: '#17110A', card: '#241A0F', cardAlt: '#302214', text: '#FBF1E4', subtext: '#D4BB99',
  muted: '#9C866A', border: '#3B2A18', primary: '#F2A54B', primaryDeep: '#A96212', primarySoft: '#33240F',
  accent: '#FFC078', success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1B1309', shadow: '#000000',
};

// ---------------------------------------------------------------------------
// چهار آواتار «نومعلم» و «معلم مجرب» — هر کدام تم اختصاصی خودش (روشن + تیره)
// ---------------------------------------------------------------------------

// تم گرم نارنجی برای «نومعلم آقا»
export const orangeLightTheme: Theme = {
  dark: false, bg: '#FDF7F0', card: '#FFFFFF', cardAlt: '#F8EDE0', text: '#33220C', subtext: '#6B5133', muted: '#867155',
  border: '#F0E3D0', primary: '#D97A29', primaryDeep: '#A85A18', primarySoft: '#FDF2E7', accent: '#9E6936',
  success: '#12863D', warning: '#B06005', danger: '#CE4145', tabBar: '#FFFFFF', shadow: '#3A2A12',
};
export const orangeDarkTheme: Theme = {
  dark: true, bg: '#17110A', card: '#241A0F', cardAlt: '#302214', text: '#FBF1E4', subtext: '#D4BB99', muted: '#A98F6E',
  border: '#3A2B1A', primary: '#E8A25E', primaryDeep: '#D97A29', primarySoft: '#33240F', accent: '#F0B878',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1C1409', shadow: '#000000',
};

// تم فیروزه‌ای-خاکستری برای «نومعلم بانو»
export const slateTealLightTheme: Theme = {
  dark: false, bg: '#F2F7F9', card: '#FFFFFF', cardAlt: '#E7F1F3', text: '#122A30', subtext: '#41606A', muted: '#5C7883',
  border: '#DFEBEE', primary: '#3E9C96', primaryDeep: '#2A7370', primarySoft: '#DFF0EE', accent: '#497D78',
  success: '#12863D', warning: '#B06005', danger: '#CE4145', tabBar: '#FFFFFF', shadow: '#123A40',
};
export const slateTealDarkTheme: Theme = {
  dark: true, bg: '#0B171B', card: '#132429', cardAlt: '#1A3138', text: '#EAF6F8', subtext: '#A8C6CC', muted: '#7FA0A8',
  border: '#22404A', primary: '#5FBDB6', primaryDeep: '#3E9C96', primarySoft: '#153438', accent: '#84CFC9',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#0E1D22', shadow: '#000000',
};

// تم سبز برای «معلم مجرب آقا»
export const greenLightTheme: Theme = {
  dark: false, bg: '#F3F8F2', card: '#FFFFFF', cardAlt: '#E9F3E8', text: '#1B2E1A', subtext: '#4A6647', muted: '#627B5F',
  border: '#DFEDDC', primary: '#2F7D4F', primaryDeep: '#1F5C38', primarySoft: '#DFF0E2', accent: '#467F5B',
  success: '#12863D', warning: '#B06005', danger: '#CE4145', tabBar: '#FFFFFF', shadow: '#1C3A22',
};
export const greenDarkTheme: Theme = {
  dark: true, bg: '#0C160D', card: '#152417', cardAlt: '#1D3220', text: '#EFF7EE', subtext: '#B2CBB0', muted: '#88A685',
  border: '#27452B', primary: '#5FBE82', primaryDeep: '#2F7D4F', primarySoft: '#163421', accent: '#7FD09B',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#101D12', shadow: '#000000',
};

// تم آلویی برای «معلم مجرب بانو»
export const plumLightTheme: Theme = {
  dark: false, bg: '#F9F4F8', card: '#FFFFFF', cardAlt: '#F4E9F1', text: '#33182B', subtext: '#6E4560', muted: '#8E6680',
  border: '#EEDFEA', primary: '#92557F', primaryDeep: '#6E3A5F', primarySoft: '#F2E2EE', accent: '#946586',
  success: '#12863D', warning: '#B06005', danger: '#CE4145', tabBar: '#FFFFFF', shadow: '#3A1E30',
};
export const plumDarkTheme: Theme = {
  dark: true, bg: '#170D15', card: '#251622', cardAlt: '#321F2E', text: '#F9EDF5', subtext: '#D2B2C7', muted: '#A67E99',
  border: '#3F2A3A', primary: '#C98CB4', primaryDeep: '#92557F', primarySoft: '#33202E', accent: '#DCA9CC',
  success: '#34D399', warning: '#FBBF24', danger: '#F2686C', tabBar: '#1C1019', shadow: '#000000',
};

export const FONT = undefined; // system default; Persian renders fine

/** نقشهٔ آواتار → تم: هر آواتار یک ظاهر رنگی مجزا دارد (۱۰ آواتار) */
export type ThemePair = { light: Theme; dark: Theme };
export const THEME_BY_AVATAR: Record<string, ThemePair> = {
  'male-serious': { light: blueLightTheme, dark: blueDarkTheme },
  'male-thoughtful': { light: tealLightTheme, dark: tealDarkTheme },
  'male-happy': { light: lightTheme, dark: darkTheme },            // آقا ۳ = ظاهر فعلی
  'female-serious': { light: roseLightTheme, dark: roseDarkTheme },
  'female-thoughtful': { light: amberLightTheme, dark: amberDarkTheme },
  'female-happy': { light: femaleLightTheme, dark: femaleDarkTheme }, // بانو ۳ = ظاهر فعلی
  // آواتارهای جدید — «نومعلم» و «معلم مجرب» با تم اختصاصی خودشان
  'male-nomoallem': { light: orangeLightTheme, dark: orangeDarkTheme },
  'male-mojerreb': { light: greenLightTheme, dark: greenDarkTheme },
  'female-nomoallem': { light: slateTealLightTheme, dark: slateTealDarkTheme },
  'female-mojerreb': { light: plumLightTheme, dark: plumDarkTheme },
};

/** انتخاب تم بر اساس آواتار (و در صورت نبود آواتار، بر اساس جنس) */
export function themeForAvatar(avatarId: string | undefined, gender: 'male' | 'female' | undefined, dark: boolean): Theme {
  const pair = avatarId ? THEME_BY_AVATAR[avatarId] : undefined;
  if (pair) return dark ? pair.dark : pair.light;
  if (gender === 'female') return dark ? femaleDarkTheme : femaleLightTheme;
  return dark ? darkTheme : lightTheme;
}

// ---------------------------------------------------------------------------
//  استاندارد خوانایی (Guidelines): انتخاب رنگ متن روی پرکنندهٔ رنگی
//  در تم تیره، رنگ‌های برند روشن‌اند ⇒ متن سفید خوانا نیست و باید سرمه‌ای شود.
// ---------------------------------------------------------------------------

function _rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function _lum(hex: string): number {
  const [r, g, b] = _rgb(hex).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** نسبت کنتراست WCAG میان دو رنگ هگز */
export function contrastRatio(a: string, b: string): number {
  const l1 = _lum(a);
  const l2 = _lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/**
 * رنگ متن روی یک پرکنندهٔ رنگی: سفید یا سرمه‌ای — هرکدام کنتراست بیشتری بدهد.
 * در تم روشن معمولاً سفید و در تم تیره سرمه‌ای برمی‌گردد.
 */
export function inkOn(bg: string): string {
  const white = '#FFFFFF';
  const ink = '#0A1B1D';
  // اولویت با سفید است (هم‌خوان با هویت برند)؛ اگر سفید به ۴٫۵:۱ نرسید، سرمه‌ای
  if (contrastRatio(bg, white) >= 4.5) return white;
  return contrastRatio(bg, ink) >= contrastRatio(bg, white) ? ink : white;
}

/**
 * رنگ متن را در همان فامیل، تا رسیدن به کنتراست ۴٫۶:۱ روی کارت تنظیم می‌کند.
 * تم روشن: تیره‌تر — تم تیره: روشن‌تر. برای رنگ‌های ثابتِ دسته‌ها و برچسب‌ها.
 */
export function legible(color: string, theme: Theme): string {
  const target = 4.6;
  if (contrastRatio(color, theme.card) >= target) return color;
  const src = _rgb(color);
  for (let i = 1; i <= 100; i++) {
    const t = i / 100;
    const c = src.map((v) => Math.round(theme.dark ? v + (255 - v) * t : v * (1 - t)));
    const hex = '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('').toUpperCase();
    if (contrastRatio(hex, theme.card) >= target) return hex;
  }
  return theme.dark ? '#FFFFFF' : '#000000';
}
