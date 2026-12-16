/**
 * مدیریار — کاربران مدرسه و گزارش فعالیت.
 *
 * فاز ۱ چندنویسندگی: دو نقش روی **یک دستگاه**. داده مشترک است و تنها چیزی که
 * جدا می‌شود «دسترسی» و «ردّ تغییرات» است. همگام‌سازی بین دستگاه‌ها فاز بعدی است؛
 * مدل همین‌جا طوری چیده شده که آن فاز بدون مهاجرت دردناک اضافه شود
 * (هر کاربر شناسهٔ ثابت دارد و هر تغییر می‌تواند با `by` مهر بخورد).
 */
import { uid } from './model/ids';
import { Role } from './perm';
import { hashPin, newSalt } from './pin';

export type User = {
  id: string;
  name: string;
  role: Role;
  /** نمک و هش رمز؛ اگر خالی باشد، ورود بدون رمز است (پیش‌فرضِ مدیر) */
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

export function makeUser(input: { name: string; role: Role; pin?: string }): User {
  const u: User = {
    id: uid(),
    name: input.name.trim(),
    role: input.role,
    active: true,
    createdAt: Date.now(),
  };
  if (input.pin) {
    u.pinSalt = newSalt();
    u.pinHash = hashPin(input.pin, u.pinSalt);
  }
  return u;
}

export function setPin(user: User, pin?: string): User {
  if (!pin) return { ...user, pinSalt: undefined, pinHash: undefined };
  const salt = newSalt();
  return { ...user, pinSalt: salt, pinHash: hashPin(pin, salt) };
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

/** پاک‌سازی داده‌های معیوبِ ذخیره‌شده (نسخه‌های قدیمی یا دستکاری دستی) */
export function normalizeUsers(raw: unknown, managerName: string): User[] {
  const arr = Array.isArray(raw) ? (raw as User[]) : [];
  const ok = arr.filter((u) => u && typeof u.id === 'string' && typeof u.name === 'string' && (u.role === 'owner' || u.role === 'deputy'));
  if (!ok.some((u) => u.role === 'owner')) {
    return [...defaultUsers(managerName), ...ok];
  }
  // فقط یک مدیر مجاز است؛ مدیرهای اضافی (دستکاری دستی) به معاون تبدیل می‌شوند
  let seenOwner = false;
  const fixed = ok.map((u) => {
    if (u.role !== 'owner') return u;
    if (!seenOwner) {
      seenOwner = true;
      return { ...u, active: true };
    }
    return { ...u, role: 'deputy' as Role };
  });
  return fixed.length ? fixed : defaultUsers(managerName);
}
