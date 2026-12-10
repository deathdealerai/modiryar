import React, { useEffect, useRef } from 'react';
import { useStore } from '../lib/store';
import { alarmAlert, ensurePermission } from '../lib/notify';
import { nowHM, todayKeyJ, toEn } from '../lib/persian';

/**
 * پایش آلارم‌های تقویم: هر ۳۰ ثانیه بررسی می‌کند آیا آلارمی برای همین دقیقه هست یا نه،
 * و با اعلان + ویبره + آهنگ آلارم هشدار می‌دهد (هر آلارم یک‌بار در روز).
 */
export function AlarmWatcher() {
  const { data, ready } = useStore();
  const fired = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!ready) return;
    ensurePermission().catch(() => {});
    const tick = () => {
      const { h, m } = nowHM();
      const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const today = todayKeyJ();
      const s = data.calendarSettings;
      (data.events || []).forEach((e) => {
        if (e.type !== 'alarm' || e.dateKey !== today || !e.time) return;
        const t = toEn(e.time).replace(/[^\d:]/g, '');
        if (t !== hhmm) return;
        const key = `${e.id}-${today}-${hhmm}`;
        if (fired.current.has(key)) return;
        fired.current.add(key);
        alarmAlert('⏰ آلارم مدیریار', e.title, { vibrate: s?.alarmVibrate !== false, sound: s?.alarmSound !== false });
      });
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [ready, data.events, data.calendarSettings]);

  return null;
}
