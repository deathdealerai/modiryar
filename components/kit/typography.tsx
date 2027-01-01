/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { Text, Platform, TextStyle, StyleProp, StyleSheet } from 'react-native';
import { textRole } from '../../lib/theme';
import { useTheme, useFontScale } from './hooks';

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

export function T(props: { children: React.ReactNode; style?: StyleProp<TextStyle>; size?: number; weight?: '400' | '500' | '600' | '700' | '800'; color?: string; center?: boolean; numberOfLines?: number; face?: FontFace; selectable?: boolean; variant?: keyof typeof textRole; ltr?: boolean }) {
  const theme = useTheme();
  const scale = useFontScale();
  const role = textRole[props.variant || 'body'];
  const { children, style, size = role.size, weight = role.weight, color, center, numberOfLines, face = 'auto', selectable } = props;
  // خانوادهٔ فونت بر اساس اندازهٔ پایه انتخاب می‌شود تا با بزرگ‌کردن متن، تیترها بدنه نشوند
  const fontFamily = fontFamilyFor(size, weight, face);
  const flat = StyleSheet.flatten(style as any) as TextStyle | undefined;
  const leading = flat?.lineHeight ?? (props.variant === 'prose' ? size * 1.75 : undefined);
  const lineHeight = typeof leading === 'number' ? leading * scale : leading;
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        {
          fontFamily,
          fontSize: size * scale,
          ...(lineHeight ? { lineHeight } : {}),
          // وزن واقعی از خود فایل فونت می‌آید؛ وزن مصنوعی خاموش می‌ماند تا فارسی خراب نشود
          fontWeight: 'normal',
          color: color ?? theme.text,
          textAlign: center ? 'center' : 'right',
          writingDirection: props.ltr ? 'ltr' : 'rtl',
          ...(props.ltr && Platform.OS === 'web' ? { direction: 'ltr' as const, unicodeBidi: 'isolate' } : {}),
        },
        style,
        lineHeight ? { lineHeight } : null,
      ]}
    >
      {children}
    </Text>
  );
}
