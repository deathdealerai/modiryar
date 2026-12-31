/**
 * مدیریار — سندهای آمادهٔ چاپ (گزارش حضور، صورت‌جلسه، فهرست جلسات با اولیا)
 *
 * این فایل «داده → سند» است و هیچ وابستگی به React Native ندارد؛ پس در تست‌ها
 * هم بدون شبیه‌ساز بررسی می‌شود. سند ساخته‌شده به `exportPdfDoc` می‌رود تا
 * PDF واقعی در حافظهٔ دستگاه ذخیره و/یا چاپ شود.
 */
import { toFa } from './persian';
import { rangeLabel, scopeSummary, scopeTitle, type AttendanceSummary, type NameGroup, type RangeMode, type ReportScope } from './domain/attendanceReport';
import type { PdfDoc } from './reportHtml';

export type SchoolInfo = { school?: string; manager?: string; academicYear?: string };

function metaOf(info: SchoolInfo, extra: string[] = []): string[] {
  return [
    info.school ? `مدرسه: ${info.school}` : '',
    info.manager ? `مدیر: ${info.manager}` : '',
    info.academicYear ? `سال تحصیلی: ${toFa(info.academicYear)}` : '',
    ...extra,
  ].filter(Boolean);
}

/** تاریخ امروز شمسی به شکل ۱۴۰۵/۰۹/۱۸ برای شناسنامهٔ سند */
function todayLabel(): string {
  try {
    return new Date().toLocaleDateString('fa-IR');
  } catch {
    return '';
  }
}

/* ------------------------------ ۱) حضور و غیاب ------------------------------ */

export function attendanceDoc(
  summary: AttendanceSummary,
  opts: {
    info: SchoolInfo;
    mode: RangeMode;
    scope?: ReportScope;
    names?: NameGroup[];
    withNames?: boolean;
  },
): PdfDoc {
  const scoped = scopeSummary(summary, opts.scope);
  const title = scopeTitle(summary, opts.scope);
  const t = scoped.totals;
  const sections: PdfDoc['sections'] = [
    {
      kind: 'stats',
      items: [
        { label: 'درصد حضور', value: `${toFa(t.presentPercent)}٪`, tone: t.presentPercent >= 90 ? 'ok' : t.presentPercent >= 75 ? 'warn' : 'bad' },
        { label: 'حاضر', value: toFa(t.present), tone: 'ok' },
        { label: 'غایب', value: toFa(t.absent), tone: t.absent ? 'bad' : 'muted' },
        { label: 'تأخیر', value: toFa(t.late), tone: t.late ? 'warn' : 'muted' },
        { label: 'ثبت‌شده', value: toFa(t.recorded), tone: 'muted' },
        { label: 'روزهای دارای ثبت', value: `${toFa(scoped.recordedDays)} از ${toFa(scoped.days)}`, tone: 'muted' },
      ],
    },
    {
      kind: 'table',
      columns: ['پایه', 'حاضر', 'غایب', 'تأخیر', 'درصد حضور', 'ثبت‌شده'],
      rows: scoped.classes.length
        ? scoped.classes.map((c) => [
            c.className,
            toFa(c.present),
            toFa(c.absent),
            toFa(c.late),
            `${toFa(c.presentPercent)}٪`,
            toFa(c.recorded),
          ])
        : [['—', '—', '—', '—', '—', '—']],
      note: 'درصد حضور بر پایهٔ ثبت‌های همان روزها محاسبه شده است (نه روزهای بدون ثبت).',
    },
  ];

  if (opts.withNames !== false && opts.names && opts.names.length) {
    const scopeClassId = opts.scope && opts.scope.kind === 'class' ? opts.scope.classId : null;
    const groups = scopeClassId ? opts.names.filter((g) => g.classId === scopeClassId) : opts.names;
    const rows: string[][] = [];
    groups.forEach((g) => {
      g.absent.forEach((e) => rows.push([g.className, e.name, 'غایب', toFa(e.days)]));
      g.late.forEach((e) => rows.push([g.className, e.name, 'تأخیر', toFa(e.days)]));
    });
    if (rows.length) {
      sections.push({
        kind: 'table',
        columns: ['پایه', 'نام و نام خانوادگی', 'وضعیت', 'تعداد روز'],
        rows,
        note: 'فهرست بالا بر پایهٔ ثبت‌های همین بازه است؛ دانش‌آموزی که وضعیتش ثبت نشده در این فهرست نمی‌آید.',
      });
    }
  }

  sections.push({ kind: 'sign', roles: ['مدیر مدرسه', 'مشاهده‌کننده / مهر'] });

  return {
    title: 'گزارش حضور و غیاب',
    subtitle: `${title} — ${rangeLabel({ from: scoped.from, to: scoped.to }, opts.mode)}`,
    meta: metaOf(opts.info, [`تاریخ تهیه: ${todayLabel()}`]),
    sections,
    footer: 'مدیریار — دستیار مدیر مدرسه · این گزارش از ثبت‌های همان بازه تولید شده است.',
  };
}

/* ------------------------------ ۲) صورت‌جلسه ------------------------------ */

export type SessionLike = {
  date: string;
  title: string;
  agenda: string;
  attendees: string;
  absentees: string;
  decisions: { id: string; text: string }[];
};

export function minutesDoc(
  councilName: string,
  session: SessionLike,
  opts: { info: SchoolInfo; members?: string[]; councilNote?: string } = { info: {} },
): PdfDoc {
  const sections: PdfDoc['sections'] = [
    {
      kind: 'kv',
      rows: [
        { k: 'عنوان جلسه', v: session.title },
        { k: 'تاریخ', v: session.date ? toFa(session.date) : '' },
        { k: 'اعضای شورا', v: (opts.members || []).join('، ') },
        { k: 'حاضران', v: session.attendees },
        { k: 'غایبان', v: session.absentees },
      ],
    },
    { kind: 'text', title: 'دستور جلسه', body: session.agenda || '—' },
    {
      kind: 'list',
      title: 'مصوبات',
      ordered: true,
      items: session.decisions.length ? session.decisions.map((d) => d.text) : ['مصوبه‌ای ثبت نشده است.'],
    },
    { kind: 'sign', roles: ['مدیر مدرسه (رئیس شورا)', 'دبیر شورا', 'مهر مدرسه'] },
  ];
  return {
    title: `صورت‌جلسهٔ ${councilName}`,
    subtitle: session.title,
    meta: metaOf(opts.info, [`تاریخ تهیه: ${todayLabel()}`]),
    sections,
    footer: opts.councilNote || 'این صورت‌جلسه در برنامهٔ مدیریار تنظیم و برای امضا آماده شده است.',
  };
}

/* --------------------------- ۳) فهرست جلسات با اولیا --------------------------- */

export type ParentMeetingLike = {
  parent: string;
  student: string;
  className?: string;
  date: string;
  time?: string;
  topic: string;
  scope: 'student' | 'class';
  done: boolean;
};

export function meetingsListDoc(
  meetings: ParentMeetingLike[],
  opts: { info: SchoolInfo; title?: string; rangeText?: string } = { info: {} },
): PdfDoc {
  const done = meetings.filter((m) => m.done);
  const pending = meetings.filter((m) => !m.done);
  const rows = (list: ParentMeetingLike[]) =>
    list.length
      ? list.map((m) => [
          toFa(m.date) + (m.time ? ` ${toFa(m.time)}` : ''),
          m.scope === 'class' ? `کلاسی — ${m.className || '—'}` : m.parent,
          m.student || m.className || '—',
          m.className || '—',
          m.topic || '—',
        ])
      : [['—', '—', '—', '—', '—']];

  return {
    title: opts.title || 'فهرست جلسات با اولیا',
    subtitle: opts.rangeText,
    meta: metaOf(opts.info, [`تاریخ تهیه: ${todayLabel()}`]),
    sections: [
      {
        kind: 'stats',
        items: [
          { label: 'کل جلسات', value: toFa(meetings.length), tone: 'muted' },
          { label: 'برگزارشده', value: toFa(done.length), tone: 'ok' },
          { label: 'در انتظار', value: toFa(pending.length), tone: pending.length ? 'warn' : 'muted' },
        ],
      },
      { kind: 'table', columns: ['تاریخ و ساعت', 'ولی / دامنه', 'دانش‌آموز', 'پایه', 'موضوع'], rows: rows(pending), note: pending.length ? 'جلسات در انتظار (برگزارنشده)' : '' },
      ...(done.length
        ? ([{ kind: 'table', columns: ['تاریخ و ساعت', 'ولی / دامنه', 'دانش‌آموز', 'پایه', 'موضوع'], rows: rows(done), note: 'جلسات برگزارشده' }] as PdfDoc['sections'])
        : []),
      { kind: 'sign', roles: ['مدیر مدرسه', 'مهر و امضا'] },
    ],
    footer: 'مدیریار — دستیار مدیر مدرسه',
  };
}
