/**
 * مدیریار — «پیام‌های روزانه»
 *
 * اعلان تکرارشوندهٔ هفتگی در گوشی (اندروید/iOS)، مستقل از آلارم‌های تقویم:
 *   • شنبه تا چهارشنبه، ۸:۰۰ صبح → «صبح بخیر، برنامه امروزت رو چک کردی؟»
 *   • جمعه تا سه‌شنبه، ۱۸:۰۰ → «وقت بخیر! برنامه فرداتو تنظیم کردی؟»
 *   • پنجشنبه، ۱۸:۰۰ → «گزارش هفته‌ای که گذشت رو نمی‌خوای؟»
 *
 * زمان‌بندی در خودِ سیستم‌عامل انجام می‌شود؛ پس حتی وقتی برنامه بسته است
 * پیام می‌رسد. هر همگام‌سازی، پیام‌های قبلی مدیریار را لغو و از نو می‌چیند.
 */
import { Platform } from 'react-native';
import { loadJSON, saveJSONStrict } from './storage';
import { DAILY_KEY, DAILY_KIND, DAILY_CHANNEL_ID, DAILY_TEXT_VERSION, DailyConfig, DEFAULT_DAILY, dailyMessages, shouldPurgeNotification } from './dailyPlan';

export { DAILY_KEY, DAILY_KIND, DAILY_CHANNEL_ID, DAILY_TEXT_VERSION, DEFAULT_DAILY, dailyMessages, dailySummary, WD, MORNING_TEXT, EVENING_TEXT, WEEKLY_TEXT, KEEP_KINDS, LEGACY_KIND_PATTERN, shouldPurgeNotification } from './dailyPlan';
export type { DailyConfig, DailyMessage } from './dailyPlan';



export async function loadDailyConfig(): Promise<DailyConfig> {
  const raw = await loadJSON<Partial<DailyConfig> | null>(DAILY_KEY, null);
  if (raw == null) return { ...DEFAULT_DAILY };
  return { enabled: raw.enabled !== false };
}

export async function saveDailyConfig(cfg: DailyConfig): Promise<boolean> {
  return saveJSONStrict(DAILY_KEY, cfg);
}

function isNative(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

export function dailySupported(): boolean {
  return isNative();
}

type NotifModule = typeof import('expo-notifications');
let cached: NotifModule | null = null;

async function notif(): Promise<NotifModule | null> {
  if (!isNative()) return null;
  if (cached) return cached;
  try {
    const mod = await import('expo-notifications');
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      } as any),
    });
    cached = mod;
    return mod;
  } catch {
    return null;
  }
}

async function ensureChannel(mod: NotifModule) {
  if (Platform.OS !== 'android') return;
  try {
    await mod.setNotificationChannelAsync(DAILY_CHANNEL_ID, {
      name: 'پیام‌های روزانهٔ مدیریار',
      description: 'یادآوری صبح و عصر و گزارش هفتگی',
      importance: mod.AndroidImportance.DEFAULT,
      enableVibrate: true,
      vibrationPattern: [0, 200, 150, 200],
      sound: 'default',
    } as any);
  } catch {
    // در صورت خطا با کانال پیش‌فرض نمایش داده می‌شود
  }
}

export type DailyPermission = 'granted' | 'denied' | 'unsupported';

export async function dailyPermission(): Promise<DailyPermission> {
  const mod = await notif();
  if (!mod) return 'unsupported';
  try {
    const cur = await mod.getPermissionsAsync();
    return cur.granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export type DailySyncResult = {
  supported: boolean;
  permission: DailyPermission;
  scheduled: number;
  total: number;
  message: string;
};

/** پاک‌کردن اعلان‌های زمان‌بندی‌شدهٔ بیلدهای قدیمی (متن‌های منقضی) */
export async function purgeLegacyNotifications(): Promise<number> {
  const mod = await notif();
  if (!mod) return 0;
  try {
    const all = await mod.getAllScheduledNotificationsAsync();
    const legacy = all.filter((n) => shouldPurgeNotification(n.content?.data));
    await Promise.all(
      legacy.map((n) => mod.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)),
    );
    return legacy.length;
  } catch {
    return 0;
  }
}

/**
 * لغو همهٔ پیام‌های روزانهٔ ثبت‌شده (فقط همین دسته) */

export async function cancelDailyMessages(): Promise<void> {
  const mod = await notif();
  if (!mod) return;
  try {
    const all = await mod.getAllScheduledNotificationsAsync();
    await Promise.all(
      all
        .filter((n) => (n.content?.data as any)?.kind === DAILY_KIND)
        .map((n) => mod.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)),
    );
  } catch {
    // بی‌صدا
  }
}

/** چند پیام روزانه در سیستم‌عامل زمان‌بندی شده است؟ */
export async function dailyScheduledCount(): Promise<number> {
  const mod = await notif();
  if (!mod) return 0;
  try {
    const all = await mod.getAllScheduledNotificationsAsync();
    return all.filter((n) => (n.content?.data as any)?.kind === DAILY_KIND).length;
  } catch {
    return 0;
  }
}

/**
 * همگام‌سازی: اگر خاموش بود همه لغو می‌شوند؛ اگر روشن بود همه از نو چیده می‌شوند.
 * روی وب پشتیبانی نمی‌شود (پیام‌های سیستمی هفتگی در وب ممکن نیست).
 */
export async function syncDailyMessages(cfg: DailyConfig, opts: { requestPermission?: boolean } = {}): Promise<DailySyncResult> {
  const list = dailyMessages();
  const mod = await notif();
  if (!mod) {
    return {
      supported: false,
      permission: 'unsupported',
      scheduled: 0,
      total: list.length,
      message: 'پیام‌های روزانه فقط در نسخهٔ نصب‌شده روی گوشی (اندروید/iOS) کار می‌کنند.',
    };
  }

  // ابتدا اعلان‌های بیلدهای قدیمی (متن‌های منقضی) پاک می‌شوند
  await purgeLegacyNotifications();
  await cancelDailyMessages();
  if (!cfg.enabled) {
    return { supported: true, permission: await dailyPermission(), scheduled: 0, total: list.length, message: 'پیام‌های روزانه خاموش است.' };
  }

  let perm = await dailyPermission();
  if (perm !== 'granted' && opts.requestPermission) {
    try {
      const req = await mod.requestPermissionsAsync();
      perm = req.granted ? 'granted' : 'denied';
    } catch {
      perm = 'denied';
    }
  }
  if (perm !== 'granted') {
    return {
      supported: true,
      permission: perm,
      scheduled: 0,
      total: list.length,
      message: 'اجازهٔ اعلان داده نشده است؛ پیام‌ها نمایش داده نمی‌شوند.',
    };
  }

  await ensureChannel(mod);
  const weeklyType = (mod as any).SchedulableTriggerInputTypes?.WEEKLY ?? 'weekly';
  let scheduled = 0;
  for (const m of list) {
    try {
      await mod.scheduleNotificationAsync({
        content: {
          title: m.title,
          body: m.body,
          sound: 'default',
          priority: mod.AndroidNotificationPriority?.DEFAULT,
          data: { kind: DAILY_KIND, id: m.id, weekday: m.weekday, hour: m.hour, text: DAILY_TEXT_VERSION },
          ...(Platform.OS === 'android' ? { channelId: DAILY_CHANNEL_ID } : {}),
        } as any,
        trigger: {
          type: weeklyType,
          weekday: m.weekday,
          hour: m.hour,
          minute: m.minute,
          ...(Platform.OS === 'android' ? { channelId: DAILY_CHANNEL_ID } : {}),
        } as any,
      });
      scheduled += 1;
    } catch {
      // یک پیام خراب نباید بقیه را متوقف کند
    }
  }

  return {
    supported: true,
    permission: perm,
    scheduled,
    total: list.length,
    message: `${scheduled} پیام هفتگی در گوشی زمان‌بندی شد.`,
  };
}
