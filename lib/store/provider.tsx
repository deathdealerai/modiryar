/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * تأمین‌کنندهٔ وضعیت برنامه (Store).
 * مسئولیت‌ها: بارگذاری داده از حافظهٔ دستگاه، مهاجرت، تم، ذخیرهٔ تغییرات.
 * منطق داده در model/ و لایهٔ کلید/ذخیره‌سازی در persistence.ts است.
 */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { AppState, Platform, useColorScheme } from 'react-native';
import { runAutoBackup } from '../autoBackup';
import { loadJSON, onStorageError, saveJSON, storageUsage, flushWrites, StorageError } from '../storage';
import { Theme, themeForAvatar } from '../theme';
import type { DataShape } from '../model/types';
import { seed } from '../model/seed';
import { clearedSampleData } from '../domain/sampleData';
import { migrate } from '../model/migrate';
import { Role, Action, can as canRole } from '../perm';
import { verifyPin } from '../pin';
import {
  User,
  AuditEvent,
  USERS_KEY,
  ACTIVE_USER_KEY,
  AUDIT_KEY,
  defaultUsers,
  makeUser,
  setPin as setUserPinRecord,
  pushAudit,
  normalizeUsers,
} from '../users';
import {
  THEME_KEY,
  loadStoredSections,
  hasStoredSections,
  hasCompleteStoredSections,
  loadLegacyBlob,
  writeAllSections,
  writeAllSectionsNow,
  writeChangedSections,
} from './persistence';

export type ThemeMode = 'system' | 'light' | 'dark';
export type FontScale = 'small' | 'normal' | 'large';
/** ضریب اندازهٔ متن برای هر گزینه (دسترس‌پذیری) */
export const FONT_SCALES: Record<FontScale, number> = { small: 0.9, normal: 1, large: 1.16 };
const FONT_KEY = 'modiryar.fontScale.v1';

export type StoreCtx = {
  theme: Theme;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  data: DataShape;
  ready: boolean;
  update: (fn: (d: DataShape) => DataShape) => void;
  resetData: () => void;
  /** پاک‌کردن دادهٔ نمونه (کلاس/دانش‌آموز/حضور/مالی…) و نگه‌داشتن تنظیمات و قالب‌ها */
  clearSampleData: () => void;
  /** آخرین خطای ذخیره‌سازی (برای نمایش نوار هشدار) */
  saveError: StorageError | null;
  clearSaveError: () => void;
  /** حجم تقریبی دادهٔ ذخیره‌شده روی دستگاه (کیلوبایت) */
  storageKB: number;

  // ── کاربران مدرسه (فاز ۱: چند نقش روی یک دستگاه) ────────────────────────
  users: User[];
  /** کاربر فعال (اگر چند کاربر نداشته باشیم، همان مدیر است) */
  me: User;
  role: Role;
  /** آیا این نقش اجازهٔ این کار را دارد؟ */
  can: (action: Action) => boolean;
  /** جابه‌جایی کاربر؛ برای کاربرِ رمزدار باید رمز درست داده شود */
  switchUser: (id: string, pin?: string) => { ok: boolean; error?: string };
  addUser: (input: { name: string; role: Role; pin?: string }) => { ok: boolean; error?: string };
  removeUser: (id: string) => { ok: boolean; error?: string };
  updateUserPin: (id: string, pin?: string) => void;
  toggleUserActive: (id: string) => void;
  /** ثبت رویداد در گزارش فعالیت */
  logEvent: (action: string, detail?: string) => void;
  audit: AuditEvent[];
  clearAudit: () => void;
};

const Ctx = createContext<StoreCtx | null>(null);
/**
 * کانال جدا برای «تم».
 * چرا جدا شد؟ هر تغییر داده (ثبت حضور، افزودن سند مالی…) کل مصرف‌کننده‌های
 * useStore را دوباره رندر می‌کرد؛ در حالی که تم تغییر نکرده بود. با جدا شدن
 * این کانال، اجزای ظاهری (مثل T و Card) فقط با تغییر واقعی تم رندر می‌شوند.
 * خروجی رندر عیناً همان است.
 */
const ThemeCtx = createContext<Theme | null>(null);
/**
 * کانال جدا برای «اندازهٔ متن».
 * متن‌ها فقط با تغییر این مقدار دوباره رندر می‌شوند، نه با هر تغییر داده.
 */
const FontScaleCtx = createContext<number>(1);
export function useFontScaleValue(): number { return useContext(FontScaleCtx); }
const FontScaleSetterCtx = createContext<(s: FontScale) => void>(() => {});
export function useFontScaleSetter() { return useContext(FontScaleSetterCtx); }
const FontScaleModeCtx = createContext<FontScale>('normal');
export function useFontScaleMode(): FontScale { return useContext(FontScaleModeCtx); }

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const sys = useColorScheme();
  const [data, setData] = useState<DataShape>(seed());
  const [ready, setReady] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [saveError, setSaveError] = useState<StorageError | null>(null);
  const [storageKB, setStorageKB] = useState(0);
  const [fontScale, setFontScaleState] = useState<FontScale>('normal');
  const [users, setUsers] = useState<User[]>([]);
  const [activeUserId, setActiveUserId] = useState<string>('');
  const [audit, setAudit] = useState<AuditEvent[]>([]);

  // هر خطای ذخیره‌سازی به کاربر نشان داده می‌شود (قبلاً بی‌صدا نادیده گرفته می‌شد)
  useEffect(() => onStorageError((e) => setSaveError(e)), []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await loadStoredSections();
        if (hasStoredSections(stored) && hasCompleteStoredSections(stored)) {
          setData(migrate(stored as any));
        } else {
          // مهاجرت از نسخهٔ قدیمی: یک blob بزرگ
          const raw = await loadLegacyBlob();
          if (raw) {
            try {
              const migrated = migrate(JSON.parse(raw) as Partial<DataShape>);
              setData(migrated);
              // همان لحظه به ساختار بخش‌بخشی منتقل کن
              await writeAllSections(migrated);
            } catch {
              setData(seed());
            }
          } else {
            // نصب تازه: داده‌های نمونهٔ آموزشی
            const fresh = seed();
            setData(fresh);
            await writeAllSections(fresh);
          }
        }
        const tm = await loadJSON<ThemeMode>(THEME_KEY, 'system');
        setThemeModeState(tm);
        const fs = await loadJSON<FontScale>(FONT_KEY, 'normal');
        setFontScaleState(fs);
        // کاربران مدرسه: اگر نبود، مدیر از نام پروفایل ساخته می‌شود
        const storedUsers = await loadJSON<unknown>(USERS_KEY, undefined);
        const managerName =
          (hasStoredSections(stored as any) ? ((stored as any).profile?.manager as string) : undefined) || 'مدیر مدرسه';
        const userList = normalizeUsers(storedUsers, managerName);
        setUsers(userList);
        const savedActive = await loadJSON<string>(ACTIVE_USER_KEY, '');
        const chosen = userList.find((u) => u.id === savedActive && u.active) || userList.find((u) => u.role === 'owner') || userList[0];
        setActiveUserId(chosen ? chosen.id : '');
        if (!storedUsers) void saveJSON(USERS_KEY, userList, 0);
        const savedAudit = await loadJSON<AuditEvent[]>(AUDIT_KEY, []);
        setAudit(Array.isArray(savedAudit) ? savedAudit : []);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const update = useCallback((fn: (d: DataShape) => DataShape) => {
    setData((prev) => {
      const next = fn(prev);
      // فقط بخش‌هایی که واقعاً تغییر کرده‌اند نوشته می‌شوند
      writeChangedSections(prev, next);
      return next;
    });
  }, []);

  const setThemeMode = useCallback((m: ThemeMode) => {
    setThemeModeState(m);
    void saveJSON(THEME_KEY, m, 0);
  }, []);

  const setFontScale = useCallback((m: FontScale) => {
    setFontScaleState(m);
    void saveJSON(FONT_KEY, m, 0);
  }, []);

  const resetData = useCallback(() => {
    const fresh = seed();
    setData(fresh);
    writeAllSectionsNow(fresh);
  }, []);

  /** حذف داده‌های نمونه — تنظیمات، آواتار، دسته‌های مالی، تقویم، چک‌لیست‌ها و پنج شورا می‌مانند */
  const clearSampleData = useCallback(() => {
    const next = clearedSampleData(data);
    setData(next);
    writeAllSectionsNow(next);
  }, [data]);

  const clearSaveError = useCallback(() => setSaveError(null), []);

  // هنگام رفتن برنامه به پس‌زمینه، نوشتن‌های معلق فوراً انجام شوند (جلوگیری از گم‌شدن آخرین تغییر)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') void flushWrites();
    });
    return () => sub.remove();
  }, []);

  // ── پشتیبان خودکار روزانه ────────────────────────────────────────────────
  // ۱) یک‌بار پس از آماده‌شدن داده، اگر امروز نسخه‌ای گرفته نشده باشد (جبران روزهای غایب)
  // ۲) هر بار خروج از برنامه: پس‌زمینه‌شدن در گوشی، پنهان‌شدن/بستن زبانه در وب
  const dataRef = useRef(data);
  dataRef.current = data;
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const run = () => {
      if (!alive) return;
      void runAutoBackup(dataRef.current).catch(() => undefined);
    };
    // جبران: اگر امروز هنوز نسخه‌ای نگرفته‌ایم
    const id = setTimeout(run, 4000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') run();
    });
    let onHide: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      onHide = () => {
        if (document.visibilityState === 'hidden') run();
      };
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('pagehide', onHide as any);
    }
    return () => {
      alive = false;
      clearTimeout(id);
      sub.remove();
      if (onHide && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('pagehide', onHide as any);
      }
    };
  }, [ready]);

  // سنجش دوره‌ای حجم داده (برای هشدار نزدیک‌شدن به سهمیه)
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const calc = async () => {
      const kb = await storageUsage();
      if (alive) setStorageKB(kb);
    };
    void calc();
    const id = setInterval(calc, 120000);
    return () => { alive = false; clearInterval(id); };
  }, [ready, data]);

  const effectiveDark = themeMode === 'system' ? sys === 'dark' : themeMode === 'dark';
  // هر آواتار تم رنگی خودش را دارد (آواتار سوم هر جنس = ظاهر فعلی برنامه)
  const theme = useMemo(
    () => themeForAvatar(data.profile.avatarId, data.profile.gender, effectiveDark),
    [data.profile.avatarId, data.profile.gender, effectiveDark],
  );

  // ── کاربران و مجوزها ────────────────────────────────────────────────────
  const me = useMemo<User>(() => {
    const found = users.find((u) => u.id === activeUserId);
    if (found) return found;
    return users[0] || { id: 'u-owner', name: 'مدیر مدرسه', role: 'owner', active: true, createdAt: Date.now() };
  }, [users, activeUserId]);

  const persistUsers = useCallback((next: User[]) => {
    setUsers(next);
    void saveJSON(USERS_KEY, next, 0);
  }, []);

  const logEvent = useCallback(
    (action: string, detail?: string) => {
      setAudit((prev) => {
        const next = pushAudit(prev, { id: me.id, name: me.name, role: me.role }, action, detail);
        void saveJSON(AUDIT_KEY, next, 0);
        return next;
      });
    },
    [me.id, me.name, me.role],
  );

  const switchUser = useCallback(
    (id: string, pin?: string) => {
      const target = users.find((u) => u.id === id);
      if (!target) return { ok: false, error: 'کاربر پیدا نشد' };
      if (!target.active) return { ok: false, error: 'این کاربر غیرفعال است' };
      if (!verifyPin(pin || '', target.pinSalt, target.pinHash)) return { ok: false, error: 'رمز درست نیست' };
      setActiveUserId(target.id);
      void saveJSON(ACTIVE_USER_KEY, target.id, 0);
      setAudit((prev) => {
        const next = pushAudit(prev, { id: target.id, name: target.name, role: target.role }, 'user.switch', 'ورود به برنامه');
        void saveJSON(AUDIT_KEY, next, 0);
        return next;
      });
      return { ok: true };
    },
    [users],
  );

  const addUser = useCallback(
    (input: { name: string; role: Role; pin?: string }) => {
      if (!canRole(me.role, 'users.manage')) return { ok: false, error: 'فقط مدیر می‌تواند کاربر اضافه کند' };
      if (!input.name.trim()) return { ok: false, error: 'نام را بنویسید' };
      if (input.role === 'owner' && users.some((u) => u.role === 'owner')) return { ok: false, error: 'مدیر از قبل وجود دارد' };
      if (input.role === 'deputy' && !input.pin) return { ok: false, error: 'برای معاون رمز لازم است' };
      const u = makeUser(input);
      persistUsers([...users, u]);
      logEvent('user.add', `${u.name} (${u.role === 'deputy' ? 'معاون' : 'مدیر'})`);
      return { ok: true };
    },
    [me.role, users, persistUsers, logEvent],
  );

  const removeUser = useCallback(
    (id: string) => {
      if (!canRole(me.role, 'users.manage')) return { ok: false, error: 'فقط مدیر می‌تواند کاربر حذف کند' };
      const target = users.find((u) => u.id === id);
      if (!target) return { ok: false, error: 'کاربر پیدا نشد' };
      if (target.role === 'owner') return { ok: false, error: 'مدیر را نمی‌توان حذف کرد' };
      persistUsers(users.filter((u) => u.id !== id));
      if (activeUserId === id) {
        const owner = users.find((u) => u.role === 'owner');
        setActiveUserId(owner ? owner.id : '');
      }
      logEvent('user.remove', target.name);
      return { ok: true };
    },
    [me.role, users, activeUserId, persistUsers, logEvent],
  );

  const updateUserPin = useCallback(
    (id: string, pin?: string) => {
      if (!canRole(me.role, 'users.manage')) return;
      persistUsers(users.map((u) => (u.id === id ? setUserPinRecord(u, pin) : u)));
      logEvent('user.pin', pin ? 'تعیین/تغییر رمز' : 'برداشتن رمز');
    },
    [me.role, users, persistUsers, logEvent],
  );

  const toggleUserActive = useCallback(
    (id: string) => {
      if (!canRole(me.role, 'users.manage')) return;
      const target = users.find((u) => u.id === id);
      if (!target || target.role === 'owner') return;
      persistUsers(users.map((u) => (u.id === id ? { ...u, active: !u.active } : u)));
      logEvent('user.toggle', `${target.name} → ${target.active ? 'غیرفعال' : 'فعال'}`);
    },
    [me.role, users, persistUsers, logEvent],
  );

  const clearAudit = useCallback(() => {
    if (!canRole(me.role, 'users.manage')) return;
    setAudit([]);
    void saveJSON(AUDIT_KEY, [], 0);
  }, [me.role]);

  const canDo = useCallback((action: Action) => canRole(me.role, action), [me.role]);

  const value = useMemo<StoreCtx>(
    () => ({
      theme, themeMode, setThemeMode, data, ready, update, resetData, clearSampleData, saveError, clearSaveError, storageKB,
      users, me, role: me.role, can: canDo, switchUser, addUser, removeUser, updateUserPin, toggleUserActive, logEvent, audit, clearAudit,
    }),
    [theme, themeMode, setThemeMode, data, ready, update, resetData, clearSampleData, saveError, clearSaveError, storageKB,
     users, me, canDo, switchUser, addUser, removeUser, updateUserPin, toggleUserActive, logEvent, audit, clearAudit],
  );

  return (
    <Ctx.Provider value={value}>
      <ThemeCtx.Provider value={theme}>
        <FontScaleSetterCtx.Provider value={setFontScale}>
          <FontScaleModeCtx.Provider value={fontScale}>
            <FontScaleCtx.Provider value={FONT_SCALES[fontScale]}>{children}</FontScaleCtx.Provider>
          </FontScaleModeCtx.Provider>
        </FontScaleSetterCtx.Provider>
      </ThemeCtx.Provider>
    </Ctx.Provider>
  );
}

/** فقط تم — بدون اشتراک در تغییر داده (کارآمدتر برای اجزای ظاهری) */
export function useThemeValue(): Theme {
  const t = useContext(ThemeCtx);
  if (!t) throw new Error('useThemeValue must be inside StoreProvider');
  return t;
}

export function useStore(): StoreCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be inside StoreProvider');
  return c;
}
