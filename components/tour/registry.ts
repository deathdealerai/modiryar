/**
 * دفترچهٔ «اهداف آموزش» — اجزای رابط خودشان را با شناسه ثبت می‌کنند تا
 * راهنمای اولین اجرا بتواند دقیقاً روی همان دکمه/کارت نورافکن بگذارد.
 * اگر هدفی پیدا نشد، کارت آموزش وسط صفحه نمایش داده می‌شود (بدون شکستن آموزش).
 */
import { useCallback } from 'react';

export type TourRect = { x: number; y: number; width: number; height: number };

const targets = new Map<string, any>();

export function setTourTarget(id: string, node: any) {
  if (node) targets.set(id, node);
  else targets.delete(id);
}

export function useTourTarget(id: string) {
  return useCallback((node: any) => setTourTarget(id, node), [id]);
}

/** اندازه/جای عنصر روی صفحه — هم در وب و هم در دستگاه */
export function measureTourTarget(id: string): Promise<TourRect | null> {
  const node = targets.get(id);
  if (!node) return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const finish = (r: TourRect | null) => {
      if (done) return;
      done = true;
      resolve(r && r.width > 4 && r.height > 4 ? r : null);
    };
    try {
      if (typeof node.measureInWindow === 'function') {
        node.measureInWindow((x: number, y: number, width: number, height: number) => finish({ x, y, width, height }));
        setTimeout(() => finish(null), 450);
        return;
      }
      if (typeof node.getBoundingClientRect === 'function') {
        const r = node.getBoundingClientRect();
        finish({ x: r.left, y: r.top, width: r.width, height: r.height });
        return;
      }
    } catch {
      // پایین‌تر: بدون نورافکن
    }
    finish(null);
  });
}
