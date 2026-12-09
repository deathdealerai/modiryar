/** مقیاس‌های مشترک طراحی — همهٔ کامپوننت‌ها از همین‌ها استفاده می‌کنند */
export const R = { xs: 10, sm: 14, md: 18, lg: 22, xl: 28, pill: 999 };
export const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30 };

/** گرادیان اصلی برند — در تم تاریک عمیق‌تر تا متن سفید خوانا بماند */
export function primaryGradient(theme: Theme): [string, string] {
  // تم تاریک: بنفشِ عمیق‌تر تا متن سفید کنتراست کافی داشته باشد (~۴.۶:۱)
  return theme.dark ? ['#5948BF', '#7E6BE0'] : [theme.primary, theme.accent];
}

/** سایهٔ نرم یکسان برای همهٔ کارت‌ها */
export function cardShadow(theme: Theme) {
  return theme.dark
    ? { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 4 }
    : { shadowColor: '#2A2250', shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 };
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
  bg: '#F7F6FD',
  card: '#FFFFFF',
  cardAlt: '#F4F2FC',
  text: '#171331',
  subtext: '#544F70',
  muted: '#8D88A8',
  border: '#ECE9F8',
  primary: '#6C5CD0',
  primaryDeep: '#513FA8',
  primarySoft: '#ECE9FB',
  accent: '#8E7DE3',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#E5484D',
  tabBar: '#FFFFFF',
  shadow: '#2A2250',
};

export const darkTheme: Theme = {
  dark: true,
  bg: '#100D1C',
  card: '#1B1730',
  cardAlt: '#241E3C',
  text: '#F5F3FC',
  subtext: '#BAB4CE',
  muted: '#7C7695',
  border: '#2C2646',
  primary: '#9A8CF0',
  primaryDeep: '#6C5CD0',
  primarySoft: '#2A2450',
  accent: '#B4A7F5',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F2686C',
  tabBar: '#161226',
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
  muted: '#B596B2',
  border: '#F2E2EF',
  primary: '#A21CAF',
  primaryDeep: '#7A1485',
  primarySoft: '#F7E4F5',
  accent: '#C84FC9',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#E5484D',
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
  muted: '#8A6E89',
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

export const FONT = undefined; // system default; Persian renders fine
