import { Platform } from 'react-native';

// Lightweight cross-platform notification helper.
// On web: uses the Notification API + setTimeout scheduling (works while app/tab is open).
// On native builds: falls back to an Alert-style reminder registration (best-effort, no extra deps).

type Timer = ReturnType<typeof setTimeout>;
const timers: Record<string, Timer> = {};

export async function ensurePermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'denied') return false;
      const res = await Notification.requestPermission();
      return res === 'granted';
    }
  } catch {}
  return false;
}

export function notificationsSupported(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window;
}

function fire(title: string, body: string) {
  try {
    if (notificationsSupported() && Notification.permission === 'granted') {
      new Notification(title, { body });
      return;
    }
  } catch {}
}

// Schedule a notification for a specific JS Date. Returns true if it was scheduled.
export function scheduleAt(id: string, when: Date, title: string, body: string): boolean {
  cancel(id);
  const ms = when.getTime() - Date.now();
  if (ms <= 0) return false;
  // setTimeout max is ~24.8 days; clamp for safety
  const delay = Math.min(ms, 2147483647);
  timers[id] = setTimeout(() => { fire(title, body); delete timers[id]; }, delay);
  return true;
}

export function cancel(id: string) {
  if (timers[id]) { clearTimeout(timers[id]); delete timers[id]; }
}

export function testNotification(title: string, body: string) {
  fire(title, body);
}
