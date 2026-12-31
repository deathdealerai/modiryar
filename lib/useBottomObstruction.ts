/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/** قلاب React برای خواندن «مانع پایین صفحه» (ارتفاع نوارهای شناور) */
import { useEffect, useState } from 'react';
import { getBottomObstruction, subscribeBottomObstruction } from './uiObstruction';

export function useBottomObstruction(): number {
  const [value, setValue] = useState<number>(getBottomObstruction());
  useEffect(() => subscribeBottomObstruction(() => setValue(getBottomObstruction())), []);
  return value;
}
