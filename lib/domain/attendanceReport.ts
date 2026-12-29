/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * منطق «تهیهٔ گزارش حضور و غیاب» — خالص و مستقل از رابط کاربری.
 *
 * خروجی برای اشتراک‌گذاری در پیام‌رسان‌ها به متن فارسی تبدیل می‌شود.
 * ساختار داده همان attendance[dateKey][classId][studentId] = status است.
 */
import type { AttendStatus, AttendanceDay } from '../model/types';
import { toGregorian, toJalali, jalaliKey, jMonths, jMonthLength, weekDayNameOfKey, parseKey, toFa } from '../persian';

export type AttendanceState = Record<string, AttendanceDay>;
export type RangeMode = 'day' | 'week' | 'month' | 'custom';

/**
 * دامنهٔ گزارش:
 *   • school → کل مدرسه
 *   • class  → یک پایه/کلاس (همان پایه‌ای که در صفحهٔ حضور انتخاب شده)
 */
export type ReportScope = { kind: 'school' } | { kind: 'class'; classId: string; className?: string };

/** جمع ستون‌ها برای ساخت خلاصهٔ محدودشده */
function totalsOf(rows: ClassSummary[]): AttendanceSummary['totals'] {
  const t = rows.reduce(
    (acc, r) => ({
      present: acc.present + r.present,
      absent: acc.absent + r.absent,
      late: acc.late + r.late,
      recorded: acc.recorded + r.recorded,
    }),
    { ...EMPTY, recorded: 0 },
  );
  return { ...t, presentPercent: percent(t.present, t.recorded) };
}


export type ReportRange = { from: string; to: string };

export type ClassLike = { id: string; name: string; studentIds: string[] };

export type StatusCounts = { present: number; absent: number; late: number };

export type ClassSummary = StatusCounts & {
  classId: string;
  className: string;
  /** تعداد ثبت‌شده‌ها در بازه */
  recorded: number;
  /** تعداد کلِ انتظار (دانش‌آموز × روزهای دارای ثبت) */
  expected: number;
  /** درصد حضور از ثبت‌شده‌ها */
  presentPercent: number;
};

export type AttendanceSummary = {
  from: string;
  to: string;
  /** تعداد روزهای تقویمی بازه */
  days: number;
  /** روزهایی که دست‌کم یک ثبت دارند */
  recordedDays: number;
  totals: StatusCounts & { recorded: number; presentPercent: number };
  classes: ClassSummary[];
};

/* ------------------------------ ابزار تاریخ ------------------------------ */

/** کلید شمسی → Date میلادی (نیمه‌شب محلی) */
function keyToDate(key: string): Date {
  const [y, m, d] = parseKey(key);
  const [gy, gm, gd] = toGregorian(y, m, d);
  return new Date(gy, gm - 1, gd);
}

/** Date میلادی → کلید شمسی */
function dateToKey(date: Date): string {
  const [y, m, d] = toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return jalaliKey(y, m, d);
}

/** کلید شمسی + چند روز */
export function addDaysToKey(key: string, days: number): string {
  const dt = keyToDate(key);
  dt.setDate(dt.getDate() + days);
  return dateToKey(dt);
}

/** شمارهٔ روز هفته با شنبه = ۰ */
export function weekIndex(key: string): number {
  const jsDay = keyToDate(key).getDay(); // ۰ = یکشنبه
  return (jsDay + 1) % 7; // شنبه = ۰
}

/** همهٔ کلیدهای روز از from تا to (شامل هر دو سر) */
export function dateKeysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 1000) {
    out.push(cur);
    cur = addDaysToKey(cur, 1);
    guard++;
  }
  return out;
}

/** بازهٔ گزارش بر پایهٔ حالت (روز/هفته/ماه/بازهٔ دلخواه) */
export function rangeFor(mode: RangeMode, anchor: string, to?: string): ReportRange {
  const [y, m] = parseKey(anchor);
  if (mode === 'day') return { from: anchor, to: anchor };
  if (mode === 'week') {
    const start = addDaysToKey(anchor, -weekIndex(anchor));
    return { from: start, to: addDaysToKey(start, 6) };
  }
  if (mode === 'month') {
    return { from: jalaliKey(y, m, 1), to: jalaliKey(y, m, jMonthLength(y, m)) };
  }
  return to && to >= anchor ? { from: anchor, to } : { from: anchor, to: anchor };
}

/** برچسب فارسی بازه برای گزارش */
export function rangeLabel(range: ReportRange, mode?: RangeMode): string {
  // RLM در ابتدای برچسب، تا مرورگر ترتیب عدد/ماه را به‌هم نریزد
  const rlm = '\u200F';
  const [fy, fm, fd] = parseKey(range.from);
  const [ty, tm, td] = parseKey(range.to);
  if (range.from === range.to) return `${rlm}${weekDayNameOfKey(range.from)} ${toFa(fd)} ${jMonths[fm - 1]} ${toFa(fy)}`;
  if (mode === 'month' && fy === ty && fm === tm) return `${rlm}${jMonths[fm - 1]} ${toFa(fy)}`;
  if (fy === ty && fm === tm) return `${rlm}${toFa(fd)} تا ${toFa(td)} ${jMonths[fm - 1]} ${toFa(fy)}`;
  if (fy === ty) return `${rlm}${toFa(fd)} ${jMonths[fm - 1]} تا ${toFa(td)} ${jMonths[tm - 1]} ${toFa(fy)}`;
  return `${rlm}${toFa(fd)} ${jMonths[fm - 1]} ${toFa(fy)} تا ${toFa(td)} ${jMonths[tm - 1]} ${toFa(ty)}`;
}

/* ------------------------------ محاسبه ------------------------------ */

const EMPTY: StatusCounts = { present: 0, absent: 0, late: 0 };

function percent(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

/** خلاصهٔ آماری بازه برای همهٔ کلاس‌ها */
export function summarizeAttendance(state: AttendanceState, range: ReportRange, classes: ClassLike[]): AttendanceSummary {
  const keys = dateKeysBetween(range.from, range.to);
  const recordedDays = keys.filter((k) => {
    const day = state[k];
    return !!day && Object.keys(day).some((cid) => Object.keys(day[cid] || {}).length > 0);
  }).length;

  const rows: ClassSummary[] = classes.map((cls) => {
    const counts: StatusCounts = { ...EMPTY };
    let recorded = 0;
    let daysWithRecord = 0;
    keys.forEach((k) => {
      const rec = state[k]?.[cls.id];
      if (!rec) return;
      const values = Object.entries(rec).filter(([sid]) => cls.studentIds.length === 0 || cls.studentIds.includes(sid));
      if (values.length === 0) return;
      daysWithRecord++;
      values.forEach(([, st]) => {
        if (st === 'present' || st === 'absent' || st === 'late') {
          counts[st]++;
          recorded++;
        }
      });
    });
    return {
      classId: cls.id,
      className: cls.name,
      ...counts,
      recorded,
      expected: cls.studentIds.length * daysWithRecord,
      presentPercent: percent(counts.present, recorded),
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      present: acc.present + r.present,
      absent: acc.absent + r.absent,
      late: acc.late + r.late,
      recorded: acc.recorded + r.recorded,
    }),
    { ...EMPTY, recorded: 0 },
  );

  return {
    from: range.from,
    to: range.to,
    days: keys.length,
    recordedDays,
    totals: { ...totals, presentPercent: percent(totals.present, totals.recorded) },
    classes: rows,
  };
}

/**
 * خلاصه را به دامنهٔ انتخاب‌شده محدود می‌کند.
 * برای «همین پایه» فقط ردیف همان کلاس می‌ماند و جمع‌ها از نو حساب می‌شوند،
 * تا متنی که به اولیا/گروه مدرسه می‌رود فقط آمار همان پایه را نشان دهد.
 */
export function scopeSummary(summary: AttendanceSummary, scope?: ReportScope): AttendanceSummary {
  if (!scope || scope.kind === 'school') return summary;
  const rows = summary.classes.filter((c) => c.classId === scope.classId);
  return { ...summary, classes: rows, totals: totalsOf(rows) };
}

/** نام پایه برای متن گزارش */
export function scopeTitle(summary: AttendanceSummary, scope?: ReportScope): string {
  if (!scope || scope.kind === 'school') return 'کل مدرسه';
  const row = summary.classes.find((c) => c.classId === scope.classId);
  return scope.className || row?.className || 'این پایه';
}

/* --------------------- نام غایب‌ها و تأخیردارها --------------------- */

export type StudentLike = { id: string; name: string };

/** یک نام با تعداد روزهایی که آن وضعیت را داشته است */
export type NameEntry = { id: string; name: string; days: number };

/** نام‌های تفکیک‌شده بر پایهٔ کلاس */
export type NameGroup = {
  classId: string;
  className: string;
  absent: NameEntry[];
  late: NameEntry[];
  /** تعداد کل (پیش از سقف نمایش) */
  absentTotal: number;
  lateTotal: number;
};

/**
 * نام دانش‌آموزان غایب و تأخیردار را در بازهٔ گزارش، به‌تفکیک کلاس برمی‌گرداند.
 * هر دانش‌آموز یک‌بار می‌آید و کنارش تعداد روزها ذکر می‌شود (مثلاً «۳ روز»).
 * `maxPerClass` سقف نمایش هر دسته است تا متن برای پیام‌رسان بیش از حد بلند نشود.
 */
export function absentLateByClass(
  state: AttendanceState,
  range: ReportRange,
  classes: ClassLike[],
  students: StudentLike[],
  opts: { maxPerClass?: number } = {},
): NameGroup[] {
  const cap = opts.maxPerClass ?? 15;
  const nameOf = new Map(students.map((st) => [st.id, st.name]));
  const keys = dateKeysBetween(range.from, range.to);

  return classes.map((cls) => {
    const absent = new Map<string, number>();
    const late = new Map<string, number>();
    keys.forEach((k) => {
      const rec = state[k]?.[cls.id];
      if (!rec) return;
      Object.entries(rec).forEach(([sid, st]) => {
        if (cls.studentIds.length > 0 && !cls.studentIds.includes(sid)) return;
        if (st === 'absent') absent.set(sid, (absent.get(sid) || 0) + 1);
        else if (st === 'late') late.set(sid, (late.get(sid) || 0) + 1);
      });
    });
    const toEntries = (m: Map<string, number>): NameEntry[] =>
      [...m.entries()]
        .map(([id, days]) => ({ id, name: (nameOf.get(id) || 'دانش‌آموز').trim(), days }))
        .sort((a, b) => (b.days - a.days) || a.name.localeCompare(b.name, 'fa'));
    const allAbsent = toEntries(absent);
    const allLate = toEntries(late);
    return {
      classId: cls.id,
      className: cls.name,
      absent: allAbsent.slice(0, cap),
      late: allLate.slice(0, cap),
      absentTotal: allAbsent.length,
      lateTotal: allLate.length,
    };
  });
}

/** متن آمادهٔ اشتراک‌گذاری گزارش */
export function buildAttendanceReportText(
  summary: AttendanceSummary,
  opts: {
    school?: string;
    manager?: string;
    mode?: RangeMode;
    scope?: ReportScope;
    /** نام غایب‌ها و تأخیردارها به تفکیک کلاس (از absentLateByClass) */
    names?: NameGroup[];
    /** اگر false باشد، فهرست نام‌ها نیامده و فقط آمار می‌آید */
    withNames?: boolean;
  } = {},
): string {
  const scoped = scopeSummary(summary, opts.scope);
  const isClass = opts.scope?.kind === 'class';
  const title = scopeTitle(summary, opts.scope);
  const p = (n: number) => toFa(n);
  const lines: string[] = [];
  lines.push('📋 گزارش حضور و غیاب مدیریار');
  if (opts.school) lines.push(`🏫 ${opts.school}`);
  if (opts.manager) lines.push(`👤 مدیر: ${opts.manager}`);
  lines.push(`📚 پایه: ${title}`);
  lines.push(`🗓 بازه: ${rangeLabel({ from: scoped.from, to: scoped.to }, opts.mode)}`);
  lines.push(`📆 روزهای دارای ثبت: ${p(scoped.recordedDays)} از ${p(scoped.days)}`);
  lines.push('———————————————');
  const showNames = opts.withNames !== false && !!opts.names?.length;
  const nameGroups = (opts.names || []).filter((g) => scoped.classes.some((c) => c.classId === g.classId));
  const nameLine = (entry: NameEntry, days: (n: number) => string) =>
    entry.days > 1 ? `${entry.name} (${days(entry.days)})` : entry.name;

  scoped.classes.forEach((c) => {
    if (c.recorded === 0) {
      lines.push(`▪️ ${c.className}: ثبتی ندارد`);
      return;
    }
    const group = nameGroups.find((g) => g.classId === c.classId);
    const hasNames = showNames && !!group && (group.absent.length > 0 || group.late.length > 0);
    // اگر نام می‌آید، سرتیتر کلاس هم لازم است (حتی در دامنهٔ «همین پایه»)
    if (!isClass || hasNames) lines.push(`▪️ ${c.className} — ثبت‌شده ${p(c.recorded)}`);
    lines.push(`   ✅ حاضر ${p(c.present)} · ⛔️ غایب ${p(c.absent)} · ⏰ تأخیر ${p(c.late)}`);
    lines.push(`   📊 حضور ${p(c.presentPercent)}٪`);
    if (hasNames && group) {
      const days = (n: number) => `${toFa(n)} روز`;
      if (group.absent.length) {
        const more = group.absentTotal > group.absent.length ? ` و ${p(group.absentTotal - group.absent.length)} نفر دیگر` : '';
        lines.push(`   ⛔️ غایب: ${group.absent.map((e) => nameLine(e, days)).join('، ')}${more}`);
      } else {
        lines.push('   ⛔️ غایب: —');
      }
      if (group.late.length) {
        const more = group.lateTotal > group.late.length ? ` و ${p(group.lateTotal - group.late.length)} نفر دیگر` : '';
        lines.push(`   ⏰ تأخیر: ${group.late.map((e) => nameLine(e, days)).join('، ')}${more}`);
      } else {
        lines.push('   ⏰ تأخیر: —');
      }
    }
  });
  const t = scoped.totals;
  lines.push('———————————————');
  lines.push(isClass ? `🏫 جمع پایهٔ ${title}` : '🏫 مجموع مدرسه');
  lines.push(`✅ حاضر ${p(t.present)} · ⛔️ غایب ${p(t.absent)} · ⏰ تأخیر ${p(t.late)}`);
  lines.push(`📊 درصد حضور: ${p(t.presentPercent)}٪`);
  if (t.recorded === 0) lines.push('⚠️ در این بازه هیچ حضوری ثبت نشده است.');
  lines.push('');
  lines.push('مدیریار — دستیار مدیریت مدرسه');
  return lines.join('\n');
}
