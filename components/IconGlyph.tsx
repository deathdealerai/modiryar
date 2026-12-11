/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * نمایش یک آیکون که یا «نام آیکون Ionicons» است یا «تصویر استیکر».
 * چرا؟ چند مورد در برنامه آیکون اختصاصی تصویری دارند (مثل چک‌لیست بهداشت و فضا)
 * ولی بقیه از کتابخانهٔ آیکون می‌آیند. این کامپوننت هر دو حالت را یکسان نشان می‌دهد
 * تا صفحه‌ها از جزئیات تصویر خبر نداشته باشند.
 */
import React from 'react';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

/** فهرست استیکرهای تصویری برنامه (کلید = همان مقدار فیلد icon) */
export const IMAGE_ICONS: Record<string, any> = {
  'school-on-hand': require('../assets/stickers/school-on-hand.png'),
  megaphone: require('../assets/stickers/megaphone.png'),
};

export function isImageIcon(name?: string): boolean {
  return !!name && !!IMAGE_ICONS[name];
}

export function IconGlyph({ name, size = 22, color, style }: { name: string; size?: number; color?: string; style?: any }) {
  const source = IMAGE_ICONS[name];
  if (source) {
    return <Image source={source} style={[{ width: size, height: size }, style]} contentFit="contain" accessibilityLabel={name === 'school-on-hand' ? 'مدرسه بر دست' : 'شیپور'} />;
  }
  return <Ionicons name={name as any} size={size} color={color} />;
}
