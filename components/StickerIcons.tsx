/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * دو آیکون اختصاصی برنامه به شکل «خطی/برداری» تا با بقیهٔ آیکون‌ها هم‌خانواده
 * باشند و با تغییر تم، رنگشان هم عوض شود (درخواست کاربر در ۱٫۰٫۱۲).
 *
 * قبلاً این دو، تصویر PNG رنگی بودند؛ تصویر ثابت با تم هماهنگ نمی‌شد.
 * حالا با SVG و رنگ تم رسم می‌شوند: هر تمی که انتخاب شود، همان رنگ را می‌گیرند.
 */
import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

/** شیپور (بلندگو) — آیکون «سخن بزرگان» در داشبورد */
export function IconHorn({ size = 22, color = '#6C4BE0', strokeWidth = 1.7 }: { size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* بدنهٔ شیپور */}
      <Path
        d="M3.9 9.9h2.6l8.2-4.7v13.6l-8.2-4.7H3.9z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* دستهٔ زیر شیپور */}
      <Path d="M7.4 14.4v2.9h2.7" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
      {/* موج‌های صدا */}
      <Path d="M17.4 9.4c.8.8 1.3 1.6 1.3 2.6s-.5 1.8-1.3 2.6" stroke={color} strokeWidth={strokeWidth * 0.85} strokeLinecap="round" />
      <Path d="M19.6 7.4c1.3 1.3 2 2.8 2 4.6s-.7 3.3-2 4.6" stroke={color} strokeWidth={strokeWidth * 0.7} strokeLinecap="round" opacity={0.65} />
    </Svg>
  );
}

/** ساختمان مدرسه روی کف دست — آیکون چک‌لیست «بهداشت و فضا» */
export function IconSchoolOnHand({ size = 22, color = '#6C4BE0', strokeWidth = 1.7 }: { size?: number; color?: string; strokeWidth?: number }) {
  /** در اندازه‌های ریز، جزئیات (پرچم، مچ، پنجره) حذف می‌شود تا آیکون خوانا بماند */
  const simple = size < 24;
  const sw = simple ? strokeWidth * 1.25 : strokeWidth;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* کف دست (کاسهٔ دست) */}
      <Path
        d="M4.1 13.5c0 4.3 2.9 6.8 7.9 6.8s7.9-2.5 7.9-6.8"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
      />
      {/* مچ دست */}
      {!simple && <Path d="M9.7 20.7v1.5M14.3 20.7v1.5" stroke={color} strokeWidth={strokeWidth * 0.8} strokeLinecap="round" opacity={0.7} />}
      {/* ساختمان مدرسه */}
      <Path d={simple ? 'M7.1 9 12 5.2l4.9 3.8' : 'M7.3 8.5 12 5.1l4.7 3.4'} stroke={color} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M8.3 8.5h7.4v4.1H8.3z" stroke={color} strokeWidth={sw} strokeLinejoin="round" />
      {/* پنجره/در */}
      <Path d="M11 12.6v-2.2h2v2.2" stroke={color} strokeWidth={simple ? sw : strokeWidth * 0.85} strokeLinejoin="round" />
      {/* پرچم کوچک روی سقف */}
      {!simple && <Circle cx={12} cy={4.1} r={0.9} fill={color} />}
    </Svg>
  );
}
