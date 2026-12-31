/**
 * مدیریار — کاربران مدرسه و گزارش فعالیت.
 *
 * حساب مدیر مدرسه و گزارش فعالیت را نگه می‌دارد. رکوردهای معاون از نسخه‌های
 * قدیمی هنگام بارگذاری حذف می‌شوند؛ رویدادهای قبلی برای حفظ سابقه باقی می‌مانند.
 */
import { uid } from './model/ids';

export type Role = 'owner';
export type User = {
  id: string;
  name: string;
  role: Role;
  /**
   * بازماندهٔ نسخه‌های چندکاربرهٔ قدیمی. در برنامه هیچ رابط کاربری برای رمز
   * وجود ندارد (`lib/pin.ts` حذف شد)؛ این دو فیلد فقط برای «حفظ دادهٔ کاربر»
   * دست‌نخورده می‌مانند تا رکورد قدیمی هنگام مهاجرت چیزی از دست ندهد.
   */
  pinSalt?: string;
  pinHash?: string;
  active: boolean;
  createdAt: number;
};

export type AuditEvent = {
  id: string;
  ts: number;
  userId: string;
  userName: string;
  role: Role;
  /** کلید کار (مثل student.create) یا برچسب آزاد */
  action: string;
  detail?: string;
};

export const USERS_KEY = 'modiryar.users.v1';
export const ACTIVE_USER_KEY = 'modiryar.activeUser.v1';
export const AUDIT_KEY = 'modiryar.audit.v1';
export const AUDIT_LIMIT = 500;
type StoredUser = Omit<User, 'role'> & { role: 'owner' | 'deputy' };

/** کاربر پیش‌فرض: همان مدیری که نامش در پروفایل است (بدون رمز) */
export function defaultUsers(managerName: string): User[] {
  return [
    {
      id: 'u-owner',
      name: (managerName || 'مدیر مدرسه').trim() || 'مدیر مدرسه',
      role: 'owner',
      active: true,
      createdAt: Date.now(),
    },
  ];
}

/** افزودن رویداد به گزارش فعالیت (با سقف، قدیمی‌ترها حذف می‌شوند) */
export function pushAudit(
  list: AuditEvent[],
  by: { id: string; name: string; role: Role },
  action: string,
  detail?: string,
): AuditEvent[] {
  const e: AuditEvent = {
    id: uid(),
    ts: Date.now(),
    userId: by.id,
    userName: by.name,
    role: by.role,
    action,
    detail,
  };
  const next = [e, ...list];
  return next.length > AUDIT_LIMIT ? next.slice(0, AUDIT_LIMIT) : next;
}

function isStoredUser(value: unknown): value is StoredUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as Record<string, unknown>;
  return typeof user.id === 'string'
    && user.id.trim().length > 0
    && typeof user.name === 'string'
    && (user.role === 'owner' || user.role === 'deputy');
}

/** حساب‌های معاونِ نسخه‌های قدیمی حذف و تنها حساب مدیر نگه داشته می‌شود. */
export function normalizeUsers(raw: unknown, managerName: string): User[] {
  const owner = Array.isArray(raw)
    ? raw.find((user): user is StoredUser => isStoredUser(user) && user.role === 'owner')
    : undefined;
  if (!owner) return defaultUsers(managerName);
  const name = managerName.trim() || owner.name.trim() || 'مدیر مدرسه';
  const pin = typeof owner.pinSalt === 'string' && typeof owner.pinHash === 'string'
    ? { pinSalt: owner.pinSalt, pinHash: owner.pinHash }
    : {};
  return [{
    id: owner.id,
    name,
    role: 'owner',
    active: true,
    createdAt: Number.isFinite(owner.createdAt) ? owner.createdAt : Date.now(),
    ...pin,
  }];
}
