/**
 * مدیریار — «گزارش هفتگی مدیر»
 *
 * چرا؟ مدیر هر هفته باید یک تصویر یک‌صفحه‌ای از مدرسه داشته باشد که
 * بتواند در گروه مدرسه یا برای اداره بفرستد. این گزارش از داده‌های
 * همان هفته ساخته می‌شود: حضور، مالی، جلسات، بازدیدها، کارها و پیشِ رو.
 *
 * همهٔ محاسبه‌ها خالص‌اند (بدون React) تا آزمون‌پذیر بمانند؛ خروجی متن،
 * HTML چاپی و «خطوط پوستر تصویری» از همین یک مدل ساخته می‌شود.
 */
import type { DataShape } from './model/types';
import { toFa, weekDayNameOfKey, shortDateLabel, todayKeyJ } from './persian';
import { addDaysToKey, dateKeysBetween, rangeFor, summarizeAttendance } from './domain/attendanceReport';
import { faToman } from './money';
import { absenteesIn } from './domain/followup';

export type WeekWindow = { from: string; to: string; label: string };

/** بازهٔ هفته — شنبه تا جمعهٔ همان هفته (بر پایهٔ تاریخ شمسی) */
export function weekWindowOf(anchorKey: string): WeekWindow {
  const r = rangeFor('week', anchorKey);
  return {
    from: r.from,
    to: r.to,
    label: `${weekDayNameOfKey(r.from)} ${shortDateLabel(r.from)} تا ${weekDayNameOfKey(r.to)} ${shortDateLabel(r.to)}`,
  };
}

export type WeeklyReport = {
  from: string;
  to: string;
  label: string;
  school: string;
  manager: string;
  year: string;
  generatedAt: number;
  /** روزهایی از هفته که حضور ثبت شده */
  daysRecorded: number;
  daysInWeek: number;
  attendance: {
    present: number;
    absent: number;
    late: number;
    recorded: number;
    presentPercent: number;
  };
  topAbsent: { name: string; className: string; count: number }[];
  classesWithoutRecord: string[];
  finance: { income: number; expense: number; balance: number; count: number };
  meetings: number;
  meetingsDone: number;
  visitsDone: number;
  visitsPending: number;
  classVisits: number;
  /** پیگیری غیبت در همین هفته: اقدام‌شده / بی‌پیگیری */
  followUps: { total: number; handled: number; pending: number };
  plansDone: number;
  plansOpen: number;
  examsNext: { title: string; className?: string; when: string }[];
  eventsNext: { title: string; when: string }[];
  /** جمله‌های آمادهٔ «نکته‌های هفته» */
  highlights: string[];
  /** کارهای پیشنهادی هفتهٔ بعد */
  nextSteps: string[];
};

const inRange = (key: string | undefined, w: WeekWindow) =>
  !!key && key >= w.from && key <= w.to;

/** ساخت گزارش هفته برای یک تاریخ مرجع (پیش‌فرض: امروز) */
export function buildWeeklyReport(data: DataShape, anchorKey: string = todayKeyJ()): WeeklyReport {
  const w = weekWindowOf(anchorKey);
  const classLikes = (data.classes || []).map((c) => ({
    id: c.id,
    name: c.name,
    studentIds: (c.students || []).map((s) => s.id),
  }));
  const att = summarizeAttendance(data.attendance as any, { from: w.from, to: w.to }, classLikes);

  // — پرغیبت‌ترین‌ها در همین هفته —
  const absents = new Map<string, number>();
  dateKeysBetween(w.from, w.to).forEach((k) => {
    const day = data.attendance[k];
    if (!day) return;
    Object.values(day).forEach((cls) => {
      Object.entries(cls || {}).forEach(([sid, st]) => {
        if (st === 'absent') absents.set(sid, (absents.get(sid) || 0) + 1);
      });
    });
  });
  const nameOf = new Map<string, { name: string; className: string }>();
  (data.classes || []).forEach((c) =>
    (c.students || []).forEach((s) => nameOf.set(s.id, { name: s.name, className: c.name })),
  );
  // — پیگیری غیبت در همین هفته —
  const followRows = absenteesIn(data, dateKeysBetween(w.from, w.to));
  const followPending = followRows.filter((r) => !r.status).length;
  const followStats = { total: followRows.length, handled: followRows.length - followPending, pending: followPending };
  const topAbsent = [...absents.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([sid, count]) => ({ name: nameOf.get(sid)?.name || '—', className: nameOf.get(sid)?.className || '', count }));

  // — مالی هفته —
  const wal = anchorKey.slice(0, 4);
  const fin = (data.finance || []).filter((f) => inRange(f.dateKey, w) && (!f.year || String(f.year).startsWith(wal)));
  const income = fin.filter((f) => f.kind === 'income').reduce((a, f) => a + (Number(f.amount) || 0), 0);
  const expense = fin.filter((f) => f.kind === 'expense').reduce((a, f) => a + (Number(f.amount) || 0), 0);

  // — جلسات، مراجعات، بازدیدها —
  const meetings = (data.meetings || []).filter((m) => inRange(m.date, w));
  const visits = (data.visits || []).filter((v) => inRange(v.date, w));
  const classVisits = (data.classVisits || []).filter((v) => inRange(v.dateKey, w));

  // — کارهای پلنر —
  const plans = (data.plans || []) as any[];
  const plansDone = plans.filter((p) => p.status === 'done' && (inRange(p.dueDate, w) || inRange(p.startDate, w))).length;
  const plansOpen = plans.filter((p) => p.status !== 'done').length;

  // — پیشِ رو (هفتهٔ بعد) —
  const nextWeek = weekWindowOf(addDaysToKey(w.to, 1));
  const examsNext = (data.exams || [])
    .filter((e: any) => inRange(e.dateKey || e.date, nextWeek))
    .slice(0, 5)
    .map((e: any) => ({ title: e.title || e.subject || 'امتحان', className: e.className, when: shortDateLabel(e.dateKey || e.date) }));
  const eventsNext = (data.events || [])
    .filter((e) => inRange(e.dateKey, nextWeek))
    .slice(0, 5)
    .map((e) => ({ title: (e as any).title || (e as any).name || 'رویداد', when: shortDateLabel(e.dateKey) }));

  const classesWithoutRecord = att.classes.filter((c) => c.recorded === 0).map((c) => c.className);

  // — نکته‌های هفته —
  const highlights: string[] = [];
  if (att.recordedDays === 0) highlights.push('این هفته هیچ حضور و غیابی ثبت نشده است.');
  else {
    highlights.push(
      `حضور در ${toFa(att.recordedDays)} روز از ${toFa(att.days)} روز هفته ثبت شد؛ ${toFa(att.totals.presentPercent)}٪ حاضر.`,
    );
    if (att.totals.absent > 0) highlights.push(`${toFa(att.totals.absent)} غیبت و ${toFa(att.totals.late)} تأخیر ثبت شده است.`);
    if (classesWithoutRecord.length) highlights.push(`${toFa(classesWithoutRecord.length)} کلاس بدون ثبت: ${classesWithoutRecord.slice(0, 3).join('، ')}`);
  }
  if (fin.length) highlights.push(`${toFa(fin.length)} سند مالی: دریافت ${faToman(income)} و پرداخت ${faToman(expense)}.`);
  if (meetings.length) highlights.push(`${toFa(meetings.length)} جلسه با اولیا (${toFa(meetings.filter((m) => m.done).length)} برگزارشده).`);
  if (classVisits.length) highlights.push(`${toFa(classVisits.length)} بازدید کلاس ثبت شده است.`);
  if (plansDone) highlights.push(`${toFa(plansDone)} کار در برنامه‌ریزی انجام شد.`);
  if (followStats.total) {
    highlights.push(
      `پیگیری غیبت: ${toFa(followStats.handled)} از ${toFa(followStats.total)} غیبت این هفته پیگیری شده است` +
        (followStats.pending ? ` (${toFa(followStats.pending)} بی‌پیگیری).` : '.'),
    );
  }
  if (highlights.length === 0) highlights.push('داده‌ای برای این هفته ثبت نشده است؛ با ثبت حضور امروز شروع کن.');

  // — پیشنهاد هفتهٔ بعد —
  const nextSteps: string[] = [];
  if (att.recordedDays < att.days) nextSteps.push('ثبت حضور روزانه را کامل کن — گزارش ماهانه از همین‌جا ساخته می‌شود.');
  if (classesWithoutRecord.length) nextSteps.push(`حضور کلاس‌های ثبت‌نشده را تکمیل کن: ${classesWithoutRecord.slice(0, 3).join('، ')}`);
  if (topAbsent.length) nextSteps.push(`با خانوادهٔ دانش‌آموزان پرغیبت تماس بگیر (${topAbsent[0].name}: ${toFa(topAbsent[0].count)} غیبت).`);
  if (followStats.pending) nextSteps.push(`${toFa(followStats.pending)} غیبت بی‌پیگیری مانده؛ از بخش «پیگیری غیبت» پیام آماده را برای ولی بفرست.`);
  if (examsNext.length) nextSteps.push(`${toFa(examsNext.length)} امتحان در هفتهٔ آینده ثبت شده؛ برنامهٔ آن را به دبیران اطلاع بده.`);
  if (!fin.length) nextSteps.push('اسناد مالی هفته را ثبت کن تا خلاصهٔ ماه دقیق بماند.');

  return {
    from: w.from,
    to: w.to,
    label: w.label,
    school: data.profile?.school || '',
    manager: data.profile?.manager || '',
    year: data.academicYear || '',
    generatedAt: Date.now(),
    daysRecorded: att.recordedDays,
    daysInWeek: att.days,
    attendance: {
      present: att.totals.present,
      absent: att.totals.absent,
      late: att.totals.late,
      recorded: att.totals.recorded,
      presentPercent: att.totals.presentPercent,
    },
    topAbsent,
    classesWithoutRecord,
    finance: { income, expense, balance: income - expense, count: fin.length },
    meetings: meetings.length,
    meetingsDone: meetings.filter((m) => m.done).length,
    visitsDone: visits.filter((v) => v.status === 'done').length,
    visitsPending: visits.filter((v) => v.status !== 'done').length,
    classVisits: classVisits.length,
    followUps: followStats,
    plansDone,
    plansOpen,
    examsNext,
    eventsNext,
    highlights,
    nextSteps,
  };
}

/** متن آمادهٔ کپی/ارسال در پیام‌رسان */
export function weeklyReportText(r: WeeklyReport): string {
  const L: string[] = [];
  L.push(`📊 گزارش هفتگی مدرسه`);
  if (r.school) L.push(`🏫 ${r.school}`);
  L.push(`🗓 ${r.label}`);
  if (r.year) L.push(`سال تحصیلی ${toFa(r.year)}`);
  L.push('');
  L.push(`✅ حضور: ${toFa(r.attendance.presentPercent)}٪ (${toFa(r.attendance.present)} حاضر، ${toFa(r.attendance.absent)} غایب، ${toFa(r.attendance.late)} تأخیر)`);
  L.push(`📅 روزهای ثبت‌شده: ${toFa(r.daysRecorded)} از ${toFa(r.daysInWeek)}`);
  if (r.finance.count) L.push(`💰 مالی: دریافت ${faToman(r.finance.income)} · پرداخت ${faToman(r.finance.expense)}`);
  if (r.meetings) L.push(`👨‍👩‍👧 جلسات اولیا: ${toFa(r.meetings)} (${toFa(r.meetingsDone)} برگزارشده)`);
  if (r.classVisits) L.push(`🔎 بازدید کلاس: ${toFa(r.classVisits)}`);
  if (r.plansDone || r.plansOpen) L.push(`📌 کارها: ${toFa(r.plansDone)} انجام‌شده · ${toFa(r.plansOpen)} در جریان`);
  if (r.topAbsent.length) {
    L.push('');
    L.push('⚠️ بیشترین غیبت:');
    r.topAbsent.forEach((s) => L.push(`• ${s.name}${s.className ? ` (${s.className})` : ''}: ${toFa(s.count)} روز`));
  }
  if (r.examsNext.length) {
    L.push('');
    L.push('📝 امتحان‌های هفتهٔ آینده:');
    r.examsNext.forEach((e) => L.push(`• ${e.title}${e.className ? ` — ${e.className}` : ''} (${e.when})`));
  }
  if (r.nextSteps.length) {
    L.push('');
    L.push('🎯 پیشنهاد هفتهٔ بعد:');
    r.nextSteps.forEach((s) => L.push(`• ${s}`));
  }
  L.push('');
  L.push('— ساخته‌شده با مدیریار؛ دستیار مدیر مدرسه');
  return L.join('\n');
}

const esc = (s: string) =>
  String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** HTML چاپی A4 — برای PDF بومی و چاپ مرورگر (سربرگ مدرسه + امضای مدیر) */
export function weeklyReportHtml(r: WeeklyReport): string {
  const kpi = (label: string, value: string, hint = '') =>
    `<div class="kpi"><div class="v">${esc(value)}</div><div class="l">${esc(label)}</div>${hint ? `<div class="h">${esc(hint)}</div>` : ''}</div>`;

  const list = (title: string, items: string[]) =>
    items.length
      ? `<div class="block"><h3>${esc(title)}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`
      : '';

  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<title>گزارش هفتگی — ${esc(r.school || 'مدرسه')}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Vazirmatn', 'Tahoma', 'DejaVu Sans', sans-serif; direction: rtl; margin: 0; color: #143538; background: #fff; }
  .head { display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 3px solid #48797D; padding-bottom: 10px; }
  .brand { font-size: 18px; font-weight: 800; color: #48797D; }
  .brand small { display: block; font-size: 10px; font-weight: 500; color: #6B7280; margin-top: 2px; }
  .school { text-align: left; font-size: 12px; line-height: 1.9; }
  .school b { font-size: 14px; }
  h1 { font-size: 19px; margin: 14px 0 4px; }
  .sub { font-size: 11px; color: #6B7280; }
  .kpis { display: flex; gap: 8px; margin: 14px 0; flex-wrap: wrap; }
  .kpi { flex: 1 1 22%; border: 1px solid #E0EEEF; border-radius: 10px; padding: 9px 10px; background: #F7FAFA; }
  .kpi .v { font-size: 17px; font-weight: 800; color: #2F565A; }
  .kpi .l { font-size: 10px; color: #6B7280; margin-top: 2px; }
  .kpi .h { font-size: 9px; color: #6F8A8C; margin-top: 3px; }
  .block { margin-top: 14px; }
  .block h3 { font-size: 12.5px; margin: 0 0 6px; color: #2F565A; border-right: 4px solid #48797D; padding-right: 8px; }
  ul { margin: 0; padding: 0 16px 0 0; font-size: 11px; line-height: 2; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
  th, td { border: 1px solid #E0EEEF; padding: 5px 7px; text-align: right; }
  th { background: #48797D; color: #fff; }
  .sign { margin-top: 22px; display: flex; justify-content: space-between; font-size: 11px; color: #6B7280; }
  .sign .box { border-top: 1px dashed #CFE1E1; padding-top: 6px; width: 42%; text-align: center; }
  .foot { margin-top: 12px; font-size: 9px; color: #6F8A8C; display: flex; justify-content: space-between; }
</style></head>
<body>
  <div class="head">
    <div class="brand">مدیریار<small>دستیار مدیر مدرسه</small></div>
    <div class="school"><b>${esc(r.school || 'مدرسه')}</b><div>مدیر: ${esc(r.manager || '—')}</div>${r.year ? `<div>سال تحصیلی ${esc(toFa(r.year))}</div>` : ''}</div>
  </div>
  <h1>گزارش هفتگی مدرسه</h1>
  <div class="sub">${esc(r.label)}</div>

  <div class="kpis">
    ${kpi('درصد حضور', `${toFa(r.attendance.presentPercent)}٪`, `${toFa(r.attendance.present)} حاضر از ${toFa(r.attendance.recorded)} ثبت`)}
    ${kpi('روزهای ثبت‌شده', `${toFa(r.daysRecorded)} / ${toFa(r.daysInWeek)}`)}
    ${kpi('غیبت و تأخیر', `${toFa(r.attendance.absent)} / ${toFa(r.attendance.late)}`)}
    ${kpi('گردش مالی هفته', faToman(r.finance.income - r.finance.expense), `دریافت ${faToman(r.finance.income)}`)}
  </div>

  ${list('نکته‌های هفته', r.highlights)}
  ${r.topAbsent.length ? `<div class="block"><h3>بیشترین غیبت</h3><table><thead><tr><th>دانش‌آموز</th><th>کلاس</th><th>روز غیبت</th></tr></thead><tbody>${r.topAbsent
    .map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.className || '—')}</td><td>${esc(toFa(s.count))}</td></tr>`)
    .join('')}</tbody></table></div>` : ''}
  ${r.examsNext.length ? list('امتحان‌های هفتهٔ آینده', r.examsNext.map((e) => `${e.title}${e.className ? ` — ${e.className}` : ''} (${e.when})`)) : ''}
  ${list('پیشنهاد برای هفتهٔ بعد', r.nextSteps)}

  <div class="sign">
    <div class="box">امضای مدیر: ${esc(r.manager || '')}</div>
    <div class="box">مهر مدرسه</div>
  </div>
  <div class="foot"><span>ساخته‌شده با مدیریار — دستیار مدیر مدرسه</span><span>تاریخ تهیه: ${esc(weekDayNameOfKey(todayKeyJ()))} ${esc(shortDateLabel(todayKeyJ()))}</span></div>
</body></html>`;
}

/** خطوط پوستر تصویری (تک‌صفحه‌ای) — برای رندر روی canvas (وب) یا نمای قابل عکس‌برداری (بومی) */
export type PosterRow = { label: string; value: string };
export type WeeklyPoster = {
  title: string;
  school: string;
  manager: string;
  subtitle: string;
  kpis: PosterRow[];
  sections: { title: string; lines: string[] }[];
  footer: string;
};

export function weeklyPoster(r: WeeklyReport): WeeklyPoster {
  return {
    title: 'گزارش هفتگی مدرسه',
    school: r.school || 'مدرسه',
    manager: r.manager || '',
    subtitle: r.label,
    kpis: [
      { label: 'درصد حضور', value: `${toFa(r.attendance.presentPercent)}٪` },
      { label: 'روزهای ثبت', value: `${toFa(r.daysRecorded)}/${toFa(r.daysInWeek)}` },
      { label: 'غایب', value: toFa(r.attendance.absent) },
      { label: 'جلسات اولیا', value: toFa(r.meetings) },
    ],
    sections: [
      { title: 'نکته‌های هفته', lines: r.highlights.slice(0, 4) },
      {
        title: 'بیشترین غیبت',
        lines: r.topAbsent.slice(0, 3).map((s) => `${s.name}${s.className ? ` (${s.className})` : ''} — ${toFa(s.count)} روز`),
      },
      { title: 'پیشنهاد هفتهٔ بعد', lines: r.nextSteps.slice(0, 3) },
    ].filter((s) => s.lines.length > 0),
    footer: 'مدیریار — دستیار مدیر مدرسه',
  };
}
