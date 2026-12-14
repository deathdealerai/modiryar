/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * پیوندهای رسمی «معلمانه‌ها» — «مرجع واحد» نشانی شبکه‌های اجتماعی.
 * هر جای برنامه (پیوندها، تنظیمات، اشتراک‌گذاری) از همین‌جا خوانده می‌شود
 * تا نشانی‌ها یک‌جا به‌روزرسانی شوند و پارامترهای ردیابی در نشانی نمانَد.
 */

export type SocialLink = {
  /** شناسهٔ پایدار (برای کلید فهرست) */
  id: 'instagram' | 'telegram';
  /** نام کانال — همان‌طور که کاربر می‌بیند */
  title: string;
  /** شناسهٔ کاربری در شبکهٔ اجتماعی */
  handle: string;
  /** نشانی کامل و تمیز */
  url: string;
  /** رنگ رسمی شبکهٔ اجتماعی */
  color: string;
  /** نام آیکون Ionicons */
  icon: string;
};

export const INSTAGRAM_URL = 'https://www.instagram.com/moallemaneha';
export const TELEGRAM_URL = 'https://t.me/moallemaneha_edu';

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'instagram',
    title: 'اینستاگرام معلمانه‌ها',
    handle: 'moallemaneha',
    url: INSTAGRAM_URL,
    color: '#E1306C',
    icon: 'logo-instagram',
  },
  {
    id: 'telegram',
    title: 'تلگرام معلمانه‌ها',
    handle: 'moallemaneha_edu',
    url: TELEGRAM_URL,
    color: '#229ED9',
    icon: 'paper-plane',
  },
];

// ---------------------------------------------------------------------------
// راه‌های ارتباطی پدیدآورنده — «مرجع واحد» صفحهٔ «درباره ما»
// (ایمیل و سیویلیکا در کنار شبکه‌های اجتماعی؛ هر کدام رنگ و آیکون خودش)
// ---------------------------------------------------------------------------

export const CONTACT_EMAIL = 'mahdihematiedu@gmail.com';
export const CIVILICA_URL = 'https://civilica.com/p/78040/';

export type ContactLink = {
  /** شناسهٔ پایدار (برای کلید فهرست) */
  id: 'instagram' | 'telegram' | 'email' | 'civilica';
  /** عنوانی که کاربر می‌بیند */
  title: string;
  /** زیرنویس (شناسه یا نشانی کوتاه) */
  subtitle: string;
  /** نشانی کامل و تمیز */
  url: string;
  /** رنگ مخصوص همان راه ارتباطی */
  color: string;
  /** نام آیکون Ionicons */
  icon: string;
};

export const CONTACT_LINKS: ContactLink[] = [
  {
    id: 'instagram',
    title: 'اینستاگرام معلمانه‌ها',
    subtitle: '@moallemaneha',
    url: INSTAGRAM_URL,
    color: '#E1306C',
    icon: 'logo-instagram',
  },
  {
    id: 'telegram',
    title: 'تلگرام معلمانه‌ها',
    subtitle: '@moallemaneha_edu',
    url: TELEGRAM_URL,
    color: '#229ED9',
    icon: 'paper-plane',
  },
  {
    id: 'email',
    title: 'ایمیل',
    subtitle: CONTACT_EMAIL,
    url: `mailto:${CONTACT_EMAIL}`,
    color: '#EA4335',
    icon: 'mail-outline',
  },
  {
    id: 'civilica',
    title: 'سیویلیکا',
    subtitle: 'civilica.com/p/78040',
    url: CIVILICA_URL,
    color: '#0F766E',
    icon: 'document-text-outline',
  },
];
