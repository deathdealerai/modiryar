/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { Text, TextStyle, StyleProp } from 'react-native';
import { useTheme } from './hooks';

export type FontFace = 'auto' | 'title' | 'body' | 'lalezar';

export function fontFamilyFor(size: number, weight: '400' | '500' | '600' | '700' | '800', face: FontFace = 'auto') {
  if (face === 'lalezar') return 'Lalezar';
  if (face === 'title') return 'BTitr';
  if (face === 'body') return weight === '400' ? 'Vazirmatn' : weight === '500' ? 'VazirmatnMedium' : 'VazirmatnBold';
  // auto: عنوان‌ها و اعداد بزرگ با BTitr، بقیه با Vazirmatn
  const isTitle = size >= 17 || weight === '800';
  if (isTitle) return 'BTitr';
  return weight === '400' ? 'Vazirmatn' : weight === '500' ? 'VazirmatnMedium' : 'VazirmatnBold';
}

export function T(props: { children: React.ReactNode; style?: StyleProp<TextStyle>; size?: number; weight?: '400' | '500' | '600' | '700' | '800'; color?: string; center?: boolean; numberOfLines?: number; face?: FontFace; selectable?: boolean }) {
  const theme = useTheme();
  const { children, style, size = 15, weight = '400', color, center, numberOfLines, face = 'auto', selectable } = props;
  const fontFamily = fontFamilyFor(size, weight, face);
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        {
          fontFamily,
          fontSize: size,
          // وزن واقعی از خود فایل فونت می‌آید؛ وزن مصنوعی خاموش می‌ماند تا فارسی خراب نشود
          fontWeight: 'normal',
          color: color ?? theme.text,
          textAlign: center ? 'center' : 'right',
          writingDirection: 'rtl',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
