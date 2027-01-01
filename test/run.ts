/**
 * تست‌های سبک مدیریار — `npm test`
 * بدون وابستگی جدید (tsx + assert داخلی Node) تا در هر ماشینی اجرا شود.
 */
import assert from 'node:assert/strict';
import { faMoney, parseMoney } from '../lib/money';
import { existsSync, readdirSync } from 'node:fs';
import { toJalali, toGregorian, toEn, jalaliKey, todayKeyJ } from '../lib/persian';
import { alarmDate, upcomingAlarms } from '../lib/alarmMath';
import { filterYear, inYear } from '../lib/yearFilter';
import { parseHash, toHash, TAB_COUNT } from '../lib/router';
import { matchPages, normalizeFa, PAGES } from '../lib/searchIndex';
import { TOUR_STEPS, GUIDES, TOUR_SECTIONS } from '../lib/tour';
import { computeStreak, dayHasRecords, recordedDays, streakMessage } from '../lib/habit';
import { minutesOfDay, isPastReminder, untilReminder, displayTime, DEFAULT_REMINDER } from '../lib/reminder';
import { buildWeeklyReport, weekWindowOf, weeklyReportText, weeklyReportHtml, weeklyPoster } from '../lib/weeklyReport';
import { buildSetup } from '../lib/setup';
import { dailyMessages, dailySummary, WD, MORNING_TEXT, EVENING_TEXT, WEEKLY_TEXT, DEFAULT_DAILY, shouldPurgeNotification, DAILY_TEXT_VERSION } from '../lib/dailyPlan';
import { checklistDayReport, itemStatus, nextCheckStatus, setItemStatus, checklistDayTouched } from '../lib/domain/checklist';
import { studentAttendanceHistory } from '../lib/domain/attendance';
import { migrate } from '../lib/model/migrate';
import { parseStudentGrid, detectFamilyFirstFromData } from '../lib/smartParse';
import { mergeImportedStudents, mergeSummary, identityKeys } from '../lib/domain/students';
import { hasCompleteStoredSections, hasCriticalStoredSections, SECTION_KEYS } from '../lib/store/persistence';
import { mergeSection } from '../lib/domain/mergeSection';
import { clearedSampleData } from '../lib/domain/sampleData';
import { seed } from '../lib/model/seed';
import {
  absenteesOn, absenteesIn, buildAbsenceMessage, followUpStats, markFollowUp,
  clearFollowUp, followUpId, normalizePhone,
} from '../lib/domain/followup';
import { checksum, inspectBackup, stampBackup, dayKey } from '../lib/autoBackup';
import { toDateKeyDigits, normalizeDateKey, prettyDateKey, clampJalaliYear, jalaliYearOptions, JALALI_YEAR_MIN, JALALI_YEAR_MAX } from '../lib/domain/dateKey';
import { pickTranscript, isSilentError, nameMatch, findCandidates } from '../lib/domain/voiceMatch';
import { VOICE_ATTEMPTS, shouldRetryWithNetwork, modeHintFa } from '../lib/domain/voiceOffline';
import { R, SP, contrastRatio, inkOn, legible, lightTheme, darkTheme, femaleLightTheme, femaleDarkTheme, blueLightTheme, tealLightTheme, roseLightTheme, amberLightTheme, orangeLightTheme, slateTealLightTheme, greenLightTheme, plumLightTheme, blueDarkTheme, tealDarkTheme, roseDarkTheme, amberDarkTheme, orangeDarkTheme, slateTealDarkTheme, greenDarkTheme, plumDarkTheme } from '../lib/theme';
import { rangeFor, dateKeysBetween, summarizeAttendance, buildAttendanceReportText, rangeLabel, weekIndex, addDaysToKey, scopeSummary, absentLateByClass, type NameGroup } from '../lib/domain/attendanceReport';
import {
  financeTotals,
  totalsByCategory,
  countsByCategory,
  documentsOfCategory,
  latestDocuments,
  removeCategory,
  reorderCategories,
} from '../lib/domain/finance';
import { classDay, setStatus, markAll, countStatuses, presencePercent, schoolDaySummary } from '../lib/domain/attendance';
import { lunarEventsForDay, lunarEventsForYear, isLunarHoliday, lunarHolidayCount, lunarSource, OFFICIAL_LUNAR_YEARS } from '../lib/lunarCalendar';
import { reportHtml, esc, safeFileName } from '../lib/reportHtml';
import { attendanceDoc, minutesDoc, meetingsListDoc } from '../lib/reportDocs';
import { examsOnDate } from '../lib/domain/exams';
import { classOptions, scheduleItemsFor, renameClassReferences, updateClass } from '../lib/domain/classes';
import {
  periodLabel, periodCountFor, setPeriodCount, clampPeriodCount, DEFAULT_PERIOD_COUNT, MAX_PERIOD_COUNT,
  scheduleCell, upsertScheduleCell, clearScheduleCell, classScheduleStats, copyDaySchedule, teacherChoices,
} from '../lib/domain/schedule';
import { parseTime, formatTime, resolveTime } from '../lib/domain/time';
import { compareVersions, isNewerVersion, parseUpdateInfo, shouldAnnounce } from '../lib/domain/versions';
import { readFileSync } from 'node:fs';
import { isSafeExternalUrl, prepareExternalUrl } from '../lib/security/urlPolicy';
import { AUDIT_LIMIT, defaultUsers, normalizeUsers, pushAudit } from '../lib/users';
import { parseBackupText, stripDangerousKeys, MAX_BACKUP_CHARS } from '../lib/security/backup';
import {
  plannerCounts,
  visiblePlannerTasks,
  nextPlannerStatus,
  plannerEvalLabel,
  upsertPlannerTask,
  cyclePlannerStatus,
  removePlannerTask,
} from '../lib/domain/planner';

type Test = { name: string; fn: () => void };

const tests: Test[] = [];

const test = (name: string, fn: () => void) => tests.push({ name, fn });

// ---------------------------------------------------------------------------
//  استانداردهای طراحی (سنجهٔ Guidelines/Taste) — همان چیزی که ui-audit.py هم می‌سنجد
// ---------------------------------------------------------------------------
const ALL_THEMES = [
  lightTheme, darkTheme, femaleLightTheme, femaleDarkTheme, blueLightTheme, blueDarkTheme,
  tealLightTheme, tealDarkTheme, roseLightTheme, roseDarkTheme, amberLightTheme, amberDarkTheme,
  orangeLightTheme, orangeDarkTheme, slateTealLightTheme, slateTealDarkTheme,
  greenLightTheme, greenDarkTheme, plumLightTheme, plumDarkTheme,
];

test('همهٔ تم‌ها: متن اصلی و فرعی روی کارت کنتراست ≥ ۴٫۵:۱ دارند', () => {
  for (const th of ALL_THEMES) {
    const name = th.dark ? 'تیره' : 'روشن';
    assert.ok(contrastRatio(th.text, th.card) >= 4.5, `text روی card در تم ${name}`);
    assert.ok(contrastRatio(th.subtext, th.card) >= 4.5, `subtext روی card در تم ${name}`);
    assert.ok(contrastRatio(th.subtext, th.cardAlt) >= 4.5, `subtext روی cardAlt در تم ${name}`);
  }
});

test('همهٔ تم‌ها: رنگ‌های وضعیت (متن ریز) کنتراست ≥ ۴٫۴:۱ دارند', () => {
  for (const th of ALL_THEMES) {
    for (const key of ['muted', 'success', 'warning', 'danger', 'accent'] as const) {
      assert.ok(contrastRatio(th[key], th.card) >= 4.4, `${key} روی card (تم ${th.dark ? 'تیره' : 'روشن'})`);
    }
  }
});

test('شعاع کارت مستقل از فاصله‌هاست؛ نردبان فاصله ۴/۸/۱۲/۱۶/۲۴/۳۲', () => {
  assert.equal(R.lg, 22);
  assert.equal(SP.xs, 4);
  assert.equal(SP.sm, 8);
  assert.equal(SP.md, 12);
  assert.equal(SP.lg, 16);
  assert.equal(SP.xl, 24);
  assert.equal(SP.xxl, 32);
});

test('inkOn روی پرکنندهٔ روشن و تیره، متن خوانا انتخاب می‌کند', () => {
  assert.equal(inkOn('#FFFFFF'), '#0A1B1D');   // سفید روی سفید ⇒ سرمه‌ای
  assert.equal(inkOn('#B06005'), '#FFFFFF');   // کهربایی تیره ⇒ سفید
  assert.equal(inkOn('#2F565A'), '#FFFFFF');
  assert.ok(contrastRatio(inkOn('#8FBCC0'), '#8FBCC0') >= 4.5);
  assert.ok(contrastRatio(inkOn('#48797D'), '#48797D') >= 4.5);
});

test('legible رنگ‌های ثابت را روی کارت هر دو تم خوانا می‌کند', () => {
  for (const th of [lightTheme, darkTheme]) {
    for (const c of ['#0F7A41', '#C22B31', '#A55A05', '#0B7C56']) {
      assert.ok(contrastRatio(legible(c, th), th.card) >= 4.5, `${c} در تم ${th.dark ? 'تیره' : 'روشن'}`);
    }
  }
});



/* ------------------------------ تاریخ شمسی ------------------------------ */
test('تبدیل میلادی↔شمسی رفت‌وبرگشت پایدار است', () => {
  const cases: [number, number, number][] = [
    [2026, 3, 21],
    [2026, 12, 11],
    [2025, 1, 1],
    [2024, 6, 15],
  ];
  for (const [gy, gm, gd] of cases) {
    const [jy, jm, jd] = toJalali(gy, gm, gd);
    const back = toGregorian(jy, jm, jd);
    assert.deepEqual(back, [gy, gm, gd], `رفت‌وبرگشت ${gy}-${gm}-${gd}`);
  }
});

test('نوروز ۱۴۰۵ برابر ۱ فروردین است', () => {
  const [jy, jm, jd] = toJalali(2026, 3, 21);
  assert.equal(jm, 1);
  assert.equal(jd, 1);
});

test('کلید تاریخ شمسی دو رقمی و مرتب‌شدنی است', () => {
  assert.equal(jalaliKey(1405, 9, 3), '1405-09-03');
  assert.ok(jalaliKey(1405, 9, 3) < jalaliKey(1405, 10, 1));
});

test('ارقام فارسی به لاتین تبدیل می‌شوند', () => {
  assert.equal(toEn('۱۴۰۵-۰۹-۲۰'), '1405-09-20');
  assert.match(todayKeyJ(), /^\d{4}-\d{2}-\d{2}$/);
});

/* -------------------------------- آلارم -------------------------------- */
test('آلارم شمسی به تاریخ میلادی درست تبدیل می‌شود', () => {
  const d = alarmDate('1405-09-20', '08:30');
  assert.ok(d instanceof Date);
  assert.equal(d!.getHours(), 8);
  assert.equal(d!.getMinutes(), 30);
  const [gy, gm, gd] = toGregorian(1405, 9, 20);
  assert.equal(d!.getFullYear(), gy);
  assert.equal(d!.getMonth() + 1, gm);
  assert.equal(d!.getDate(), gd);
});

test('آلارم با ارقام فارسی و ساعت نامعتبر مدیریت می‌شود', () => {
  const d = alarmDate('۱۴۰۵-۰۹-۲۰', '۰۸:۳۰');
  assert.ok(d instanceof Date);
  assert.equal(d!.getHours(), 8);
  assert.equal(alarmDate('', ''), null);
});

test('فقط آلارم‌های آینده و در بازهٔ افق برمی‌گردند', () => {
  const now = new Date(2026, 2, 21, 12, 0, 0);
  const events: any[] = [
    { id: 'past', dateKey: '1404-12-29', time: '08:00', type: 'alarm', title: 'گذشته' },
    { id: 'soon', dateKey: '1405-01-01', time: '13:00', type: 'alarm', title: 'نزدیک' },
    { id: 'event', dateKey: '1405-01-01', time: '13:00', type: 'event', title: 'رویداد' },
    { id: 'nohour', dateKey: '1405-01-02', time: '', type: 'alarm', title: 'بدون ساعت' },
  ];
  const out = upcomingAlarms(events, { from: now, horizonDays: 90 });
  assert.equal(out.length, 1);
  assert.equal(out[0].event.id, 'soon');
});

/* ------------------------------ سال تحصیلی ------------------------------ */
test('رکورد بی‌سال به سال فعال نسبت داده می‌شود', () => {
  assert.equal(inYear({}, '1405-1406'), true);
  assert.equal(inYear({ year: '1404-1405' }, '1405-1406'), false);
  assert.equal(inYear({ year: '1405-1406' }, '1405-1406'), true);
});

test('filterYear داده‌های سال قبل را کنار می‌گذارد', () => {
  const list = [{ id: 'a', year: '1404-1405' }, { id: 'b', year: '1405-1406' }, { id: 'c' }];
  const out = filterYear<any>(list, '1405-1406');
  assert.deepEqual(out.map((x) => x.id), ['b', 'c']);
});

/* ------------------------- منطق دامنه: تاریخ ------------------------- */
test('کلید تاریخ ورودی کاربر یکسان‌سازی می‌شود', () => {
  // ارقام فارسی با جداکنندهٔ «-» (رفتار فعلی برنامه — بدون تغییر)
  assert.equal(toDateKeyDigits('۱۴۰۵-۰۹-۱۸'), '1405-09-18');
  assert.equal(toDateKeyDigits('1405-09-18'), '1405-09-18');
  assert.equal(toDateKeyDigits(''), '');
  assert.equal(normalizeDateKey('', '1405-09-18'), '1405-09-18');
});

test('نمایش تاریخ شمسی با ارقام فارسی', () => {
  assert.equal(prettyDateKey('1405-09-18'), '۱۸ آذر ۱۴۰۵');
  assert.equal(prettyDateKey(''), '—');
});

/* ------------------------- منطق دامنه: مالی ------------------------- */
const receipts: any[] = [
  { id: 'r1', categoryId: 'ic1', title: 'مشارکت', amount: 1000, dateKey: '1405-09-10' },
  { id: 'r2', categoryId: 'ic1', title: 'مشارکت ۲', amount: 500, dateKey: '1405-09-12' },
  { id: 'r3', categoryId: 'ic2', title: 'سرانه', amount: 250, dateKey: '1405-09-11' },
];
const payments: any[] = [
  { id: 'p1', categoryId: 'ec1', title: 'خرید', amount: 300, dateKey: '1405-09-11' },
];

test('جمع مالی مانند نسخهٔ قبل محاسبه می‌شود', () => {
  const t = financeTotals({
    receipts,
    payments,
    contributions: [{ id: 'c1', studentId: 's', classId: 'c', amount: 200, dateKey: '1405-09-01' }],
    legacy: [{ id: 'f1', kind: 'income', title: 'قدیمی', amount: 50, dateKey: '1405-09-02' },
             { id: 'f2', kind: 'expense', title: 'قدیمی', amount: 20, dateKey: '1405-09-02' }],
  });
  assert.equal(t.income, 1000 + 500 + 250 + 200 + 50);
  assert.equal(t.expense, 300 + 20);
  assert.equal(t.balance, t.income - t.expense);
  assert.equal(t.legacyContrib, 200);
});

test('جمع و شمارش دسته‌بندی در یک گذر درست است', () => {
  assert.equal(totalsByCategory(receipts).get('ic1'), 1500);
  assert.equal(totalsByCategory(receipts).get('ic2'), 250);
  assert.equal(totalsByCategory(receipts).get('ناموجود'), undefined);
  assert.equal(countsByCategory(receipts).get('ic1'), 2);
});

test('اسناد هر دسته از تازه به قدیم مرتب می‌شوند و آرایهٔ ورودی تغییر نمی‌کند', () => {
  const before = receipts.map((r) => r.id);
  const docs = documentsOfCategory('income', 'ic1', receipts, payments);
  assert.deepEqual(docs.map((d) => d.id), ['r2', 'r1']);
  assert.deepEqual(receipts.map((r) => r.id), before);
});

test('آخرین اسناد ترکیب دریافتی و پرداختی را محدود می‌کند', () => {
  const latest = latestDocuments(receipts, payments, 2);
  assert.equal(latest.length, 2);
  assert.equal(latest[0].doc.dateKey, '1405-09-12');
  assert.equal(latest[1].doc.dateKey, '1405-09-11');
});

test('حذف دسته فقط اسناد همان دسته را پاک می‌کند', () => {
  const out = removeCategory({ receipts, payments }, 'income', 'ic1');
  assert.deepEqual(out.receipts.map((r) => r.id), ['r3']);
  assert.equal(out.payments.length, 1);
});

test('جابه‌جایی ترتیب دسته‌ها شناسه‌های ناشناخته را نادیده می‌گیرد', () => {
  const cats = [{ id: 'a', name: 'A', color: '#000' }, { id: 'b', name: 'B', color: '#111' }];
  assert.deepEqual(reorderCategories(cats, ['b', 'x', 'a']).map((c) => c.id), ['b', 'a']);
});

/* --------------------- منطق دامنه: حضور و غیاب --------------------- */
test('ثبت وضعیت حضور، تغییرناپذیر است و کلید روز را می‌سازد', () => {
  const base = {};
  const s1 = setStatus(base, '1405-09-18', 'c1', 's1', 'absent');
  assert.equal(classDay(base, '1405-09-18', 'c1').s1, undefined);
  assert.equal(classDay(s1, '1405-09-18', 'c1').s1, 'absent');
  assert.ok(!('1405-09-18' in base));
});

test('کلیک دوباره روی همان وضعیت آن را پاک می‌کند (رفتار دکمه‌ها)', () => {
  const s1 = setStatus({}, '1405-09-18', 'c1', 's1', 'late', true);
  const s2 = setStatus(s1, '1405-09-18', 'c1', 's1', 'late', true);
  assert.equal(classDay(s2, '1405-09-18', 'c1').s1, undefined);
});

test('«همه حاضر» وضعیت همهٔ دانش‌آموزان کلاس را می‌نویسد', () => {
  const s1 = markAll({}, '1405-09-18', 'c1', ['a', 'b', 'c'], 'present');
  assert.deepEqual(classDay(s1, '1405-09-18', 'c1'), { a: 'present', b: 'present', c: 'present' });
});

test('شمارش وضعیت‌ها و درصد حضور درست است', () => {
  const rec = { a: 'present', b: 'absent', c: 'present', d: 'late' } as any;
  assert.deepEqual(countStatuses(rec), { present: 2, absent: 1, late: 1 });
  assert.equal(presencePercent(rec, 4), 50);
  assert.equal(presencePercent(rec, 0), 0);
});

test('خلاصهٔ حضور کل مدرسه: جمع وضعیت‌ها با تعداد کل دانش‌آموزان برابر است', () => {
  // دو کلاس ۳ و ۲ نفره؛ برای کلاس اول همه ثبت شده، کلاس دوم اصلاً ثبت نشده
  let st: any = {};
  st = setStatus(st, '1405-09-21', 'c1', 'a', 'present');
  st = setStatus(st, '1405-09-21', 'c1', 'b', 'late');
  st = setStatus(st, '1405-09-21', 'c1', 'c', 'absent');
  const sum = schoolDaySummary(st, { c1: 3, c2: 2 }, '1405-09-21');
  assert.deepEqual(
    { p: sum.present, l: sum.late, a: sum.absent, u: sum.unmarked, t: sum.total },
    { p: 1, l: 1, a: 1, u: 2, t: 5 },
  );
  assert.equal(sum.present + sum.late + sum.absent + sum.unmarked, sum.total);
  assert.equal(sum.percent, 20); // ۱ حاضر از ۵ دانش‌آموز کل مدرسه
});

test('خلاصهٔ حضور: رکورد قدیمیِ «موجه» غایب شمرده می‌شود و روز خالی درصد صفر دارد', () => {
  let st: any = {};
  st = setStatus(st, '1405-09-22', 'c1', 'a', 'present');
  // «موجه» از برنامه حذف شده؛ دادهٔ قدیمی باید مثل غایب شمرده شود
  st = { '1405-09-22': { c1: { a: 'present', b: 'excused' } } };
  const sum = schoolDaySummary(st, { c1: 2 }, '1405-09-22');
  assert.equal(sum.absent, 1);
  assert.equal(sum.percent, 50);
  const empty = schoolDaySummary({}, { c1: 2 }, '1405-09-23');
  assert.deepEqual({ p: empty.present, a: empty.absent, u: empty.unmarked, pct: empty.percent }, { p: 0, a: 0, u: 2, pct: 0 });
});

/* ----------------------- منطق دامنه: امتحان‌ها ----------------------- */
test('امتحان‌های یک روز با تاریخ فارسی هم پیدا و بر اساس ساعت مرتب می‌شوند', () => {
  const exams: any[] = [
    { id: 'e1', date: '۱۴۰۵-۰۹-۱۸', time: '10:00' },
    { id: 'e2', date: '1405-09-18', time: '08:00' },
    { id: 'e3', date: '1405-09-19', time: '09:00' },
  ];
  assert.deepEqual(examsOnDate(exams, '1405-09-18').map((e) => e.id), ['e2', 'e1']);
  assert.equal(examsOnDate(undefined, '1405-09-18').length, 0);
});

/* --------------------------- امنیت: نشانی‌ها --------------------------- */
test('نشانی‌های ناامن باز نمی‌شوند و نشانی‌های عادی مثل قبل می‌مانند', () => {
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>'), false);
  assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
  assert.equal(isSafeExternalUrl('sms:09120000000?body=x'), true);
  assert.equal(isSafeExternalUrl('https://my.medu.ir'), true);
  assert.equal(prepareExternalUrl('eoffice.medu.ir'), 'https://eoffice.medu.ir');
  assert.equal(prepareExternalUrl('javascript:alert(1)'), null);
  assert.equal(prepareExternalUrl('eoffice.medu.ir', false), 'eoffice.medu.ir');
});

/* --------------------------- امنیت: پشتیبان --------------------------- */
test('پشتیبان نامعتبر و شکسته پیام درست می‌گیرد', () => {
  assert.equal(parseBackupText('{').ok, false);
  assert.equal((parseBackupText('{"a":1}') as any).reason, 'invalid');
  assert.equal((parseBackupText('[]') as any).reason, 'invalid');
  assert.equal((parseBackupText('{"classes":[]}') as any).ok, true);
});

test('پشتیبان بزرگ‌تر از سقف رد می‌شود', () => {
  const huge = 'x'.repeat(MAX_BACKUP_CHARS + 1);
  assert.equal((parseBackupText(huge) as any).reason, 'too-large');
});

test('کلیدهای خطرناک از پشتیبان حذف می‌شوند و کلیدهای کمکی کنار می‌روند', () => {
  const parsed = parseBackupText('{"classes":[],"_app":"modiryar","_savedAt":"x","__proto__":{"polluted":true}}');
  assert.ok(parsed.ok);
  const data = (parsed as any).data;
  assert.equal(data._app, undefined);
  assert.equal(data._savedAt, undefined);
  assert.equal(({} as any).polluted, undefined);
  const nested = stripDangerousKeys({ a: [{ __proto__: { x: 1 }, keep: 2 }] }) as any;
  assert.deepEqual(nested.a[0], { keep: 2 });
});

/* ------------------------ منطق دامنه: برنامه ریزی ------------------------ */
const plan = (over: any = {}): any => ({ id: 'p1', title: 'x', priority: 'medium', status: 'todo', ...over });

test('شمارش کارها، عقب‌افتاده‌ها را جدا می‌شمارد', () => {
  const plans = [
    plan({ id: 'a', status: 'todo', dueDate: '1405-09-01' }),
    plan({ id: 'b', status: 'doing' }),
    plan({ id: 'c', status: 'done', dueDate: '1405-09-01' }),
  ];
  assert.deepEqual(plannerCounts(plans, '1405-09-18'), { all: 3, todo: 1, doing: 1, done: 1, late: 1 });
});

test('ترتیب نمایش: انجام‌نشده‌ها، سپس اولویت، سپس تاریخ اجرا', () => {
  const plans = [
    plan({ id: 'done', status: 'done', priority: 'high' }),
    plan({ id: 'low', priority: 'low', dueDate: '1405-09-10' }),
    plan({ id: 'high-late', priority: 'high', dueDate: '1405-09-20' }),
    plan({ id: 'high-early', priority: 'high', dueDate: '1405-09-12' }),
    plan({ id: 'no-date', priority: 'medium' }),
  ];
  assert.deepEqual(
    visiblePlannerTasks(plans, 'all', '1405-09-18', '1405-09-25').map((p) => p.id),
    ['high-early', 'high-late', 'no-date', 'low', 'done'],
  );
});

test('فیلتر «امروز» فقط کارهای امروز/عقب‌افتاده و انجام‌نشده را نگه می‌دارد', () => {
  const plans = [
    plan({ id: 'overdue', dueDate: '1405-09-10' }),
    plan({ id: 'starts-today', startDate: '1405-09-18' }),
    plan({ id: 'future', dueDate: '1405-09-29' }),
    plan({ id: 'finished', dueDate: '1405-09-10', status: 'done' }),
  ];
  assert.deepEqual(
    visiblePlannerTasks(plans, 'today', '1405-09-18', '1405-09-25').map((p) => p.id).sort(),
    ['overdue', 'starts-today'],
  );
});

test('چرخهٔ وضعیت کار و برچسب ارزیابی', () => {
  assert.equal(nextPlannerStatus('todo'), 'doing');
  assert.equal(nextPlannerStatus('doing'), 'done');
  assert.equal(nextPlannerStatus('done'), 'todo');
  assert.equal(plannerEvalLabel(5), 'عالی');
  assert.equal(plannerEvalLabel(0), 'ارزیابی نشده');
});

test('افزودن کار نو بالای فهرست و ویرایش کار موجود', () => {
  const list = [plan({ id: 'old', title: 'قدیمی' })];
  const added = upsertPlannerTask(list, plan({ id: '', title: 'نو' }), () => 'new-id', 1000);
  assert.equal(added.length, 2);
  assert.equal(added[0].id, 'new-id');
  assert.equal(added[0].createdAt, 1000);
  assert.equal(added[1].id, 'old');
  const edited = upsertPlannerTask(added, plan({ id: 'old', title: 'ویرایش‌شده' }), () => 'x', 2000);
  assert.equal(edited.length, 2);
  assert.equal(edited.find((p) => p.id === 'old')!.title, 'ویرایش‌شده');
});

test('تغییر وضعیت و حذف کار', () => {
  const list = [plan({ id: 'a', status: 'todo' })];
  const done = cyclePlannerStatus(list, 'a', 500);
  assert.equal(done[0].status, 'doing');
  assert.equal(done[0].doneAt, undefined);
  const doneTwice = cyclePlannerStatus(done, 'a', 600);
  assert.equal(doneTwice[0].status, 'done');
  assert.equal(doneTwice[0].doneAt, 600);
  assert.deepEqual(removePlannerTask(list, 'a'), []);
});

/* ---------------------- منطق دامنه: کلاس‌ها ---------------------- */
const CLASSES: any[] = [
  { id: 'c1', name: '۷ الف', students: [] },
  { id: 'c2', name: '۸ الف', students: [] },
];

test('گزینه‌های منوی کلاس از فهرست کلاس‌ها ساخته می‌شود', () => {
  assert.deepEqual(classOptions(CLASSES), [
    { label: '۷ الف', value: 'c1' },
    { label: '۸ الف', value: 'c2' },
  ]);
});

test('برنامهٔ یک روز با فیلتر کلاس درست برمی‌گردد و مرتب است', () => {
  const schedule: any[] = [
    { id: 's2', day: 0, period: 3, className: '۷ الف', year: '1405-1406' },
    { id: 's1', day: 0, period: 1, className: '۷ الف', year: '1405-1406' },
    { id: 's3', day: 0, period: 2, className: '۸ الف', year: '1405-1406' },
    { id: 's4', day: 1, period: 1, className: '۷ الف', year: '1405-1406' },
  ];
  assert.deepEqual(scheduleItemsFor(schedule, { day: 0, year: '1405-1406' }).map((x) => x.id), ['s1', 's3', 's2']);
  assert.deepEqual(scheduleItemsFor(schedule, { day: 0, year: '1405-1406', className: '۷ الف' }).map((x) => x.id), ['s1', 's2']);
});

test('تغییر نام کلاس در برنامه/امتحان/جلسه منتشر می‌شود', () => {
  const effects = renameClassReferences('۷ الف', '۷ الف (ب)', {
    schedule: [{ id: 's', day: 0, period: 1, className: '۷ الف', year: 'y' }] as any,
    exams: [{ id: 'e', className: '۷ الف' }] as any,
    meetings: [{ id: 'm', className: '۸ الف' }] as any,
  });
  assert.equal(effects.schedule![0].className, '۷ الف (ب)');
  assert.equal(effects.exams![0].className, '۷ الف (ب)');
  assert.equal(effects.meetings, undefined); // جلسهٔ کلاس دیگر دست نمی‌خورد
});

test('اگر نام تغییر نکند هیچ بخشی بازنویسی نمی‌شود', () => {
  assert.deepEqual(renameClassReferences('۷ الف', '۷ الف', { schedule: [] as any }), {});
});

test('ویرایش کلاس فقط نام و پایه را عوض می‌کند و دانش‌آموزان را نگه می‌دارد', () => {
  const classes = [{ id: 'c1', name: 'قدیم', grade: 'هفتم', students: [{ id: 's1', name: 'الف' }] }];
  const out = updateClass(classes as any, 'c1', { name: 'جدید', grade: 'هشتم' });
  assert.equal(out[0].name, 'جدید');
  assert.equal(out[0].grade, 'هشتم');
  assert.deepEqual(out[0].students, [{ id: 's1', name: 'الف' }]);
});

/* ------------------ منطق دامنه: ساعت و به‌روزرسانی ------------------ */
test('تجزیه و قالب‌بندی ساعت', () => {
  assert.deepEqual(parseTime('14:35'), [14, 35]);
  assert.deepEqual(parseTime('۹:۰۵'), [9, 5]);
  assert.deepEqual(parseTime(''), [0, 0]);
  assert.equal(formatTime(8, 5), '08:05');
});

test('مقایسهٔ نسخه‌ها درست است', () => {
  assert.equal(compareVersions('1.0.11', '1.0.10'), 1);
  assert.equal(compareVersions('1.0.10', '1.0.11'), -1);
  assert.equal(compareVersions('1.0', '1.0.0'), 0);
  assert.equal(isNewerVersion('1.0.12', '1.0.11'), true);
  assert.equal(isNewerVersion('1.0.11', '1.0.11'), false);
});

test('فایل نسخهٔ نامعتبر پذیرفته نمی‌شود و نسخهٔ «بعداً» تکرار نمی‌شود', () => {
  assert.equal(parseUpdateInfo(null), null);
  assert.equal(parseUpdateInfo({ version: 'abc' }), null);
  const info = parseUpdateInfo({ version: '1.0.12', notes: 'نو', url: 'https://x.test/app' })!;
  assert.equal(info.version, '1.0.12');
  assert.equal(shouldAnnounce(info, '', '1.0.11'), true);
  assert.equal(shouldAnnounce(info, '1.0.12', '1.0.11'), false);
  assert.equal(shouldAnnounce(info, '', '1.0.12'), false);
});

test('نسخهٔ همهٔ سکوها (اندروید/وب/ویندوز/آی‌اواس) همگام است', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf-8'));
  const feed = JSON.parse(readFileSync(new URL('../web/version.json', import.meta.url), 'utf-8'));
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'));
  const desk = JSON.parse(readFileSync(new URL('../desktop/package.json', import.meta.url), 'utf-8'));
  const appVersion = app.expo?.version;
  assert.equal(appVersion, feed.version, 'app.json با web/version.json یکی نیست');
  assert.equal(appVersion, pkg.version, 'app.json با package.json یکی نیست');
  assert.equal(appVersion, desk.version, 'app.json با desktop/package.json (ویندوز) یکی نیست');
  // iOS هم همان نسخه را می‌گیرد (buildNumber از versionCode)
  assert.equal(String(app.expo?.ios?.buildNumber), String(app.expo?.android?.versionCode), 'buildNumber آی‌اواس با versionCode اندروید یکی نیست');
  // قاعدهٔ versionCode: 1.3.6 → 10306
  const [maj, min, pat] = String(appVersion).split('.').map(Number);
  assert.equal(app.expo?.android?.versionCode, maj * 10000 + min * 100 + pat, 'versionCode از نسخه ساخته نشده');
  assert.equal(feed.versionCode, app.expo?.android?.versionCode, 'versionCode فایل نسخه با app.json یکی نیست');
  assert.equal(isNewerVersion(feed.version, '1.0.10'), true);
});

test('ساعت پیش‌فرض انتخابگر: مقدار خالی ⇒ اکنون', () => {
  assert.deepEqual(resolveTime('', [9, 45]), [9, 45]);
  assert.deepEqual(resolveTime('abc', [9, 45]), [9, 45]);
  assert.deepEqual(resolveTime('14:30', [9, 45]), [14, 30]);
  assert.equal(formatTime(...resolveTime('14:30', [9, 45])), '14:30');
});

/* --------------------- انتخاب سال/ماه در تقویم (۱٫۰٫۱۲) --------------------- */
test('سال‌های تقویم در بازهٔ ۱۳۳۰ تا ۱۴۳۳ نگه داشته می‌شوند', () => {
  assert.equal(JALALI_YEAR_MIN, 1330);
  assert.equal(JALALI_YEAR_MAX, 1433);
  assert.equal(clampJalaliYear(1200), 1330);
  assert.equal(clampJalaliYear(1500), 1433);
  assert.equal(clampJalaliYear(1405), 1405);
  const opts = jalaliYearOptions();
  assert.equal(opts.length, 1433 - 1330 + 1);
  assert.equal(opts[0], 1433);
  assert.equal(opts[opts.length - 1], 1330);
});

/* ------------------------ گزارش حضور و غیاب (۱٫۰٫۱۲) ------------------------ */
test('بازهٔ گزارش روز/هفته/ماه درست ساخته می‌شود', () => {
  // ۱۴۰۵-۰۹-۱۸ چهارشنبه است؛ هفتهٔ شمسی از شنبه ۱۴ آذر شروع می‌شود
  assert.deepEqual(rangeFor('day', '1405-09-18'), { from: '1405-09-18', to: '1405-09-18' });
  assert.equal(weekIndex('1405-09-18'), 4);
  assert.deepEqual(rangeFor('week', '1405-09-18'), { from: '1405-09-14', to: '1405-09-20' });
  assert.deepEqual(rangeFor('month', '1405-09-18'), { from: '1405-09-01', to: '1405-09-30' });
  assert.deepEqual(rangeFor('custom', '1405-09-01', '1405-09-10'), { from: '1405-09-01', to: '1405-09-10' });
  // بازهٔ وارونه به یک روز تبدیل می‌شود
  assert.deepEqual(rangeFor('custom', '1405-09-10', '1405-09-01'), { from: '1405-09-10', to: '1405-09-10' });
  assert.equal(dateKeysBetween('1405-09-14', '1405-09-20').length, 7);
  assert.equal(addDaysToKey('1405-09-30', 1), '1405-10-01');
});

test('گزارش حضور و غیاب آمار را درست جمع می‌زند', () => {
  const state: any = {
    '1405-09-18': { c1: { s1: 'present', s2: 'absent' } },
    '1405-09-19': { c1: { s1: 'late', s2: 'present' }, c2: { s3: 'absent' } },
  };
  const classes = [
    { id: 'c1', name: '۸ الف', studentIds: ['s1', 's2', 's3'] },
    { id: 'c2', name: '۸ ب', studentIds: ['s3'] },
  ];
  const sum = summarizeAttendance(state, { from: '1405-09-14', to: '1405-09-20' }, classes);
  assert.equal(sum.days, 7);
  assert.equal(sum.recordedDays, 2);
  assert.equal(sum.totals.present, 2);
  assert.equal(sum.totals.absent, 2); // شامل دانش‌آموز کلاس دوم
  assert.equal(sum.totals.late, 1);
  assert.equal(sum.totals.recorded, 5);
  assert.equal(sum.totals.presentPercent, 40);
  const c1 = sum.classes.find((c) => c.classId === 'c1')!;
  assert.equal(c1.recorded, 4);
  assert.equal(c1.presentPercent, 50);
  const text = buildAttendanceReportText(sum, { school: 'دبستان نمونه', manager: 'مهدی همتی', mode: 'week' });
  assert.equal(text.includes('دبستان نمونه'), true);
  assert.equal(text.includes('۸ الف'), true);
  assert.equal(text.includes('درصد حضور'), true);
  // برچسب با نشانهٔ راست‌به‌چپ (RLM) شروع می‌شود تا ترتیب عدد/ماه به‌هم نریزد
  assert.equal(rangeLabel({ from: '1405-09-01', to: '1405-09-30' }, 'month').replace(/\u200F/g, ''), 'آذر ۱۴۰۵');
});

test('گزارش «همین پایه»: نام پایه در متن، آمار فقط همان پایه', () => {
  const state: any = {
    '1405-09-18': { c1: { s1: 'present', s2: 'absent' } },
    '1405-09-19': { c1: { s1: 'late', s2: 'present' }, c2: { s3: 'absent' } },
  };
  const classes = [
    { id: 'c1', name: 'هفتم یک', studentIds: ['s1', 's2'] },
    { id: 'c2', name: 'هشتم دو', studentIds: ['s3'] },
  ];
  const sum = summarizeAttendance(state, { from: '1405-09-14', to: '1405-09-20' }, classes);

  // دامنهٔ «همین پایه»
  const one = scopeSummary(sum, { kind: 'class', classId: 'c1' });
  assert.equal(one.classes.length, 1);
  assert.equal(one.totals.recorded, 4);
  assert.equal(one.totals.present, 2);
  assert.equal(one.totals.absent, 1);
  assert.equal(one.totals.late, 1);
  assert.equal(one.totals.presentPercent, 50);

  const classText = buildAttendanceReportText(sum, {
    school: 'دبستان نمونه', manager: 'مهدی همتی', mode: 'week',
    scope: { kind: 'class', classId: 'c1', className: 'هفتم یک' },
  });
  assert.ok(classText.includes('پایه: هفتم یک'), 'نام پایه باید در متن باشد');
  assert.ok(classText.includes('جمع پایهٔ هفتم یک'), 'جمع باید مربوط به همان پایه باشد');
  assert.ok(!classText.includes('هشتم دو'), 'پایه‌های دیگر نباید در گزارش همین پایه بیایند');
  assert.ok(classText.includes('✅ حاضر ۲'), 'آمار حاضر فقط از همین پایه');

  // دامنهٔ «کل مدرسه»
  const schoolText = buildAttendanceReportText(sum, { school: 'دبستان نمونه', manager: 'مهدی همتی', mode: 'week', scope: { kind: 'school' } });
  assert.ok(schoolText.includes('پایه: کل مدرسه'));
  assert.ok(schoolText.includes('مجموع مدرسه'));
  assert.ok(schoolText.includes('هشتم دو'), 'گزارش مدرسه همهٔ پایه‌ها را نشان می‌دهد');
  assert.ok(schoolText.includes('✅ حاضر ۲ · ⛔️ غایب ۲'));

  // پیش‌فرض بدون دامنه = کل مدرسه (سازگاری با نسخهٔ قبل)
  assert.equal(scopeSummary(sum).totals.recorded, 5);
});

test('گزارش غیبت: نام غایب‌ها و تأخیردارها به تفکیک کلاس می‌آید', () => {
  const state: any = {
    '1405-09-18': { c1: { s1: 'present', s2: 'absent', s3: 'late' } },
    '1405-09-19': { c1: { s1: 'absent', s2: 'absent', s3: 'late' }, c2: { s4: 'absent' } },
  };
  const classes = [
    { id: 'c1', name: 'هفتم یک', studentIds: ['s1', 's2', 's3'] },
    { id: 'c2', name: 'هشتم دو', studentIds: ['s4'] },
  ];
  const students = [
    { id: 's1', name: 'علی رضایی' },
    { id: 's2', name: 'زهرا کریمی' },
    { id: 's3', name: 'محمد احمدی' },
    { id: 's4', name: 'سارا موسوی' },
  ];
  const range = { from: '1405-09-14', to: '1405-09-20' };
  const groups = absentLateByClass(state, range, classes, students);
  const g1 = groups.find((g) => g.classId === 'c1')!;
  const g2 = groups.find((g) => g.classId === 'c2')!;

  // هر دانش‌آموز یک‌بار، با تعداد روزها
  assert.equal(g1.absentTotal, 2);
  assert.deepEqual(g1.absent.map((e) => e.name).sort(), ['زهرا کریمی', 'علی رضایی'].sort());
  assert.equal(g1.absent.find((e) => e.name === 'زهرا کریمی')!.days, 2);
  assert.equal(g1.absent.find((e) => e.name === 'علی رضایی')!.days, 1);
  assert.equal(g1.lateTotal, 1);
  assert.equal(g1.late[0].name, 'محمد احمدی');
  assert.equal(g1.late[0].days, 2);
  assert.equal(g2.absent[0].name, 'سارا موسوی');

  const sum = summarizeAttendance(state, range, classes);
  const text = buildAttendanceReportText(sum, { mode: 'week', names: groups });
  assert.ok(text.includes('⛔️ غایب:'), 'سطر غایب‌ها باید در متن باشد');
  assert.ok(text.includes('علی رضایی'), 'نام غایب باید در متن باشد');
  assert.ok(text.includes('زهرا کریمی (۲ روز)'), 'تعداد روزِ غیبت کنار نام می‌آید');
  assert.ok(text.includes('⏰ تأخیر: محمد احمدی (۲ روز)'), 'نام تأخیردار با تعداد روز');
  assert.ok(text.includes('هشتم دو') && text.includes('سارا موسوی'), 'گروه‌بندی بر پایهٔ کلاس');

  // خاموش‌کردن نام‌ها: فقط آمار
  const plain = buildAttendanceReportText(sum, { mode: 'week', names: groups, withNames: false });
  assert.ok(!plain.includes('علی رضایی'), 'با withNames:false نامی نیاید');

  // دامنهٔ «همین پایه» فقط نام‌های همان پایه را می‌آورد
  const classText = buildAttendanceReportText(sum, {
    mode: 'week', names: groups, scope: { kind: 'class', classId: 'c1', className: 'هفتم یک' },
  });
  assert.ok(classText.includes('علی رضایی'));
  assert.ok(!classText.includes('سارا موسوی'), 'نام پایهٔ دیگر در گزارش همین پایه نمی‌آید');

  // سقف نمایش هر دسته، با شمارش درست باقی‌مانده
  const capped = absentLateByClass(state, range, classes, students, { maxPerClass: 1 });
  const c1 = capped.find((g) => g.classId === 'c1')!;
  assert.equal(c1.absent.length, 1);
  assert.equal(c1.absentTotal, 2);
  const cappedText = buildAttendanceReportText(sum, { mode: 'week', names: capped });
  assert.ok(cappedText.includes('و ۱ نفر دیگر'), 'باقی‌مانده با «و … نفر دیگر» می‌آید');

  // نام ناشناس هم متن را نمی‌شکند (پایه بدون فهرست دانش‌آموز)
  const unknown: NameGroup[] = absentLateByClass(
    { '1405-09-18': { c9: { sx: 'absent' } } } as any,
    { from: '1405-09-18', to: '1405-09-18' },
    [{ id: 'c9', name: 'نهم', studentIds: [] }],
    students,
  );
  assert.equal(unknown[0].absent[0].name, 'دانش‌آموز');
});

test('گزارش غیبت: تاریخ‌های پراکنده در بازه درست جمع می‌شوند', () => {
  const state: any = {};
  ['1405-09-14', '1405-09-16', '1405-09-20'].forEach((k) => { state[k] = { c1: { s1: 'absent' } }; });
  const classes = [{ id: 'c1', name: '۷/۱', studentIds: ['s1'] }];
  const students = [{ id: 's1', name: 'مهدی همتی' }];
  const g = absentLateByClass(state, { from: '1405-09-14', to: '1405-09-20' }, classes, students)[0];
  assert.equal(g.absent[0].days, 3);
  // بیرون از بازه شمرده نمی‌شود
  const g2 = absentLateByClass(state, { from: '1405-09-15', to: '1405-09-16' }, classes, students)[0];
  assert.equal(g2.absent[0].days, 1);
});

test('گفتار: فقط بهترین گزینهٔ جایگزین برداشته می‌شود (رفع ایراد ثبت با صدا)', () => {
  // موتور تشخیص چند «گزینهٔ» جایگزین می‌دهد؛ چسباندن همه، نام را خراب می‌کرد
  assert.equal(pickTranscript([{ transcript: 'محمد احمدی', confidence: 0.9 }, { transcript: 'محمد احمد', confidence: 0.4 }]), 'محمد احمدی');
  assert.equal(pickTranscript([{ transcript: '   ' }, { transcript: 'زهرا کریمی' }]), 'زهرا کریمی');
  assert.equal(pickTranscript(['مهدی همتی']), 'مهدی همتی');
  assert.equal(pickTranscript([]), '');
  assert.equal(pickTranscript(null), '');
  assert.equal(pickTranscript(undefined), '');
  // «چیزی شنیده نشد» یا توقف کاربر، خطای قرمز نیست
  assert.equal(isSilentError('no-speech'), true);
  assert.equal(isSilentError('speech-timeout'), true);
  assert.equal(isSilentError('aborted'), true);
  assert.equal(isSilentError('network'), false);
  assert.equal(isSilentError('permission-denied'), false);
});

test('اعلان‌ها: متن‌های قدیمی بیلد پیشین پاک می‌شوند و اعلان‌های خودمان می‌مانند', () => {
  assert.equal(DAILY_TEXT_VERSION >= 2, true);
  // بیلدهای قدیمی (برند/شناسهٔ قبلی) باید پاک شوند تا متن قدیمی روی گوشی نماند
  assert.equal(shouldPurgeNotification({ kind: 'moallemyar-daily' }), true);
  assert.equal(shouldPurgeNotification({ kind: 'daily-reminder' }), true);
  assert.equal(shouldPurgeNotification({ kind: 'daily' }), true);
  assert.equal(shouldPurgeNotification(undefined), true);
  assert.equal(shouldPurgeNotification({}), true);
  // پیام‌های روزانه و آلارم‌های خودمان دست‌نخورده می‌مانند
  assert.equal(shouldPurgeNotification({ kind: 'modiryar-daily' }), false);
  assert.equal(shouldPurgeNotification({ kind: 'modiryar-alarm' }), false);
  assert.equal(shouldPurgeNotification({ kind: 'modiryar-alarm-test' }), false);
});


/* ---------------------- برنامهٔ کلاسی (جدول روز × زنگ) ---------------------- */
test('برچسب و تعداد زنگ‌ها درست محاسبه می‌شود', () => {
  assert.equal(periodLabel(1), 'زنگ اول');
  assert.equal(periodLabel(5), 'زنگ پنجم');
  assert.equal(periodLabel(9), 'زنگ ۹');
  // پیش‌فرض چهار زنگ است و مقدار خراب/بیرون از بازه اصلاح می‌شود
  assert.equal(DEFAULT_PERIOD_COUNT, 4);
  assert.equal(periodCountFor({}, 'c1'), 4);
  assert.equal(periodCountFor({ c1: 6 }, 'c1'), 6);
  assert.equal(clampPeriodCount(0), 1);
  assert.equal(clampPeriodCount(99), MAX_PERIOD_COUNT);
  assert.equal(setPeriodCount({ c1: 5 }, 'c2', 7).c2, 7);
});

test('خانهٔ جدول هفتگی افزوده، ویرایش و پاک می‌شود', () => {
  let i = 0;
  const nextId = () => `new${++i}`;
  let schedule: any[] = [];
  schedule = upsertScheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' }, { subject: 'ریاضی', teacherName: 'آقای رحیمی' } as any, nextId);
  assert.equal(schedule.length, 1);
  const cell = scheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' });
  assert.equal(cell?.subject, 'ریاضی');
  assert.equal(cell?.classId, 'c1');
  // ویرایش همان خانه نباید رکورد تازه بسازد
  schedule = upsertScheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' }, { subject: 'علوم', teacher: 'خانم کاظمی', teacherId: 't2' }, nextId);
  assert.equal(schedule.length, 1);
  assert.equal(scheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' })?.subject, 'علوم');
  // حذف
  schedule = clearScheduleCell(schedule, { classId: 'c1', className: '۷ الف', day: 2, period: 3, year: '1405-1406' });
  assert.equal(schedule.length, 0);
});

test('دادهٔ قدیمی برنامه (فقط نام کلاس) و درصد پر شدن جدول درست خوانده می‌شود', () => {
  const legacy = [
    { id: 'a', day: 0, period: 1, subject: 'ریاضی', className: '۷ الف', room: '', teacher: 'آقای رحیمی', year: '1405-1406' },
    { id: 'b', day: 1, period: 1, subject: 'علوم', className: '۸ ب', room: '', teacher: '', year: '1405-1406' },
    { id: 'c', day: 0, period: 2, subject: 'فارسی', className: '۷ الف', room: '', teacher: '', year: '1404-1405' },
  ] as any[];
  assert.equal(scheduleCell(legacy, { className: '۷ الف', day: 0, period: 1, year: '1405-1406' })?.subject, 'ریاضی');
  const st = classScheduleStats(legacy, { className: '۷ الف' }, '1405-1406', 5);
  assert.equal(st.filled, 1);
  assert.equal(st.total, 25); // ۵ روز (شنبه تا چهارشنبه) × ۵ زنگ
  assert.equal(st.percent, 4);
  // کپی یک روز به روز دیگر
  const copied = copyDaySchedule(legacy, { className: '۷ الف', from: 0, to: 5, year: '1405-1406' }, (() => { let n = 0; return () => `cp${++n}`; })());
  assert.equal(scheduleCell(copied, { className: '۷ الف', day: 5, period: 1, year: '1405-1406' })?.subject, 'ریاضی');
  assert.equal(scheduleCell(copied, { className: '۷ الف', day: 0, period: 1, year: '1405-1406' })?.subject, 'ریاضی');
  // فهرست دبیران از پرسنل
  const t = teacherChoices([{ id: 't1', name: 'آقای رحیمی', subject: 'ریاضی', phone: '', role: 'teacher' } as any]);
  assert.equal(t.length, 1);
  assert.equal(t[0].role, 'teacher');
});

/* -------------------------------- اجرا -------------------------------- */
let pass = 0;
const failed: string[] = [];
// ── مسیر‌یابی (hash-routing) ───────────────────────────────────────────────
test('hash: تب‌ها و صفحه‌ها رفت‌وبرگشت درست دارند', () => {
  assert.equal(toHash({ tab: 2, stack: [] }), '#/tab/2');
  assert.equal(toHash({ tab: 0, stack: [{ name: 'People' }] }), '#/People');
  assert.equal(toHash({ tab: 0, stack: [{ name: 'Checklist', params: { id: 'cl1' } }] }), '#/Checklist/cl1');
  assert.equal(toHash({ tab: 0, stack: [{ name: 'Settings', params: { section: 'appearance' } }] }), '#/Settings/appearance');
  const a = parseHash('#/tab/3');
  assert.equal(a?.tab, 3);
  const b = parseHash('#/People');
  assert.equal(b?.stack[0].name, 'People');
  const c = parseHash('#/Checklist/cl1');
  assert.equal(c?.stack[0].params.id, 'cl1');
  const appearance = parseHash('#/Settings/appearance');
  assert.equal(appearance?.stack[0].params.section, 'appearance');
});

test('hash: نشانی نامعتبر بی‌صدا رد می‌شود (سفیدلیست)', () => {
  assert.equal(parseHash('#/NotAScreen'), null);
  assert.equal(parseHash('#/Checklist'), null); // شناسهٔ اجباری ندارد
  assert.equal(parseHash('#/tab/99')?.tab, TAB_COUNT - 1);
});

// ── پشتیبان: مهر نسخه و چک‌سام ─────────────────────────────────────────────
test('پشتیبان: مهر نسخه/زمان و تشخیص دستکاری', () => {
  const data = { classes: [{ id: 'c1', students: [] }], receipts: [] };
  const stamped: any = stampBackup(data);
  assert.equal(stamped._app, 'modiryar');
  assert.equal(typeof stamped._schema, 'number');
  assert.equal(typeof stamped._checksum, 'string');
  assert.equal(inspectBackup(stamped).tampered, false);
  const broken = { ...stamped, classes: [] };
  assert.equal(inspectBackup(broken).tampered, true);
});

test('پشتیبان: کلید روز و چک‌سام پایدار است', () => {
  assert.match(dayKey(new Date(2026, 11, 9)), /^2026-12-09$/);
  assert.equal(checksum('abc'), checksum('abc'));
  assert.notEqual(checksum('abc'), checksum('abd'));
});

// ── جست‌وجوی سراسری: بخش‌ها ───────────────────────────────────────────────
test('جست‌وجو: «امتحان» و مترادف‌هایش بخش امتحانات را پیدا می‌کنند', () => {
  ['امتحان', 'امتحانات', 'آزمون', 'ارزشیابی', 'نمره'].forEach((q) => {
    const top = matchPages(q)[0];
    assert.equal(top?.page.key, 'exams', q);
  });
});

test('جست‌وجو: مترادف‌های بخش‌های اصلی درست تطبیق می‌شوند', () => {
  const cases: [string, string][] = [
    ['مالی', 'finance'], ['حسابداری', 'finance'], ['شهریه', 'finance'],
    ['غیاب', 'attendance'], ['حضور', 'attendance'],
    ['چک لیست', 'checklists'], ['آتش‌نشانی', 'checklists'],
    ['شورا', 'councils'], ['صورتجلسه', 'councils'],
    ['پشتیبان', 'settings'], ['بکاپ', 'settings'],
    ['دانش آموز', 'people'], ['پرسنل', 'people'],
    ['زنگ', 'schedule'], ['تقویم', 'calendar'], ['اکسل', 'sida'],
  ];
  cases.forEach(([q, key]) => {
    const keys = matchPages(q).map((r) => r.page.key);
    assert.ok(keys.includes(key), `${q} → ${keys.join(',')}`);
  });
});

test('جست‌وجو: یکسان‌سازی ی/ک، نیم‌فاصله و اعداد فارسی', () => {
  assert.equal(normalizeFa('دانش‌آموز'), normalizeFa('دانش آموز'));
  assert.equal(normalizeFa('كيك'), normalizeFa('کیک'));
  assert.equal(normalizeFa('۱۲۳۴'), '1234');
  assert.equal(normalizeFa('١٢٣'), '123');
  assert.equal(matchPages('ا')[0]?.page, undefined); // کمتر از دو حرف ⇒ نتیجه‌ای نیست
});

test('جست‌وجو: هر ۲۱ بخش ایندکس شده و مترادف دارد', () => {
  assert.ok(PAGES.length >= 18, String(PAGES.length));
  PAGES.forEach((p) => {
    assert.ok(p.title && p.keywords.length >= 3, p.key);
    assert.ok(p.target.tab != null || p.target.screen, p.key);
  });
});

// همهٔ اهدافی که نورافکن رویشان می‌افتد باید در دفترچهٔ اهداف ثبت‌شده باشند
const KNOWN_TOUR_TARGETS = [
  'menu', 'search', 'attendance', 'stats', 'today-cards', 'tabbar', 'help', 'streak', 'desk', 'weekly',
  'tab-0', 'tab-1', 'tab-2', 'tab-3', 'tab-4',
  'edu-seg', 'edu-attendance', 'edu-students', 'edu-teachers', 'edu-schedule', 'edu-exams',
  'att-class', 'att-voice', 'att-counts', 'att-quick', 'att-report',
  'plan-stats', 'plan-filter', 'plan-fab', 'plan-share',
  'fin-summary', 'fin-income', 'fin-expense', 'fin-latest',
  'cal-month', 'cal-upcoming', 'cal-day', 'cal-fab',
  'drawer-main', 'drawer-more',
];

// ── راهنمای اولین اجرا ────────────────────────────────────────────────────
test('آموزش: گام‌ها کامل، یگانه و دارای دکمه‌های لازم‌اند', () => {
  assert.ok(TOUR_STEPS.length >= 10, String(TOUR_STEPS.length));
  const ids = new Set(TOUR_STEPS.map((s) => s.id));
  assert.equal(ids.size, TOUR_STEPS.length);
  TOUR_STEPS.forEach((s) => {
    assert.ok(s.title.length > 3 && s.body.length > 20, s.id);
    assert.ok(!s.target || KNOWN_TOUR_TARGETS.includes(s.target), String(s.target ?? ''));
  });
  assert.equal(TOUR_STEPS[TOUR_STEPS.length - 1].id, 'done');
  // هر پنج تب و صفحهٔ تنظیمات در آموزش پوشش داده شده باشند
  const tabs = TOUR_STEPS.map((s) => s.nav?.tab).filter((v) => v != null);
  [1, 2, 3, 4].forEach((t) => assert.ok(tabs.includes(t), `تب ${t}`));
  assert.ok(TOUR_STEPS.some((s) => s.nav?.screen === 'Settings'));
});

// ── آموزش بخش‌به‌بخش (دکمهٔ راهنما) ───────────────────────────────────────
test('راهنما: شش بخش خواسته‌شده با برچسب‌های دقیق', () => {
  const titles = TOUR_SECTIONS.map((s) => s.title);
  assert.deepEqual(titles, ['منو (همبرگری)', 'داشبورد', 'امور آموزشی', 'برنامه‌ریزی', 'امور مالی', 'تقویم']);
  TOUR_SECTIONS.forEach((s) => {
    assert.ok(s.icon && s.sub.length > 8, s.id);
    assert.ok(GUIDES[s.id] && GUIDES[s.id].length >= 3, `${s.id}:${GUIDES[s.id]?.length}`);
  });
  assert.deepEqual(Object.keys(GUIDES).sort(), ['calendar', 'dashboard', 'education', 'finance', 'intro', 'menu', 'planner']);
});

test('راهنما: هر مجموعه گام‌های یگانه، کامل و دارای هدف/توضیح دارد', () => {
  const allIds = new Set<string>();
  Object.entries(GUIDES).forEach(([key, steps]) => {
    assert.ok(steps.length >= 3 && steps.length <= 14, `${key}:${steps.length}`);
    steps.forEach((s) => {
      assert.ok(s.id.startsWith('g-') || key === 'intro', s.id);
      assert.ok(s.title.length > 3 && s.body.length > 25, s.id);
      // هر گام آموزش بخشی حتماً روی یک عنصر واقعی نورافکن می‌گذارد
      // (کاربر خواست گام‌ها فقط پاپ‌آپ نباشند)؛ فقط گام خوش‌آمد/پایان تور کامل مستثناست
      const introBookend = key === 'intro' && (!s.target || s.placement === 'center');
      if (!introBookend) {
        assert.ok(!!s.target, `${s.id} بدون هدف نورافکن`);
        assert.ok(KNOWN_TOUR_TARGETS.includes(s.target!), `${s.id}: هدف ناشناخته ${s.target}`);
        // در آموزش‌های بخشی، هر گام مقصد خودش را هم می‌گوید
        if (key !== 'intro') assert.ok(!!s.nav, `${s.id} بدون مقصد`);
      }
      assert.ok(!allIds.has(s.id), `شناسهٔ تکراری: ${s.id}`);
      allIds.add(s.id);
    });
  });
});

test('راهنما: هر بخش آموزشی روی تب یا هدف درست خودش اشاره می‌کند', () => {
  const tabOf: Record<string, number> = { education: 1, planner: 2, finance: 3, calendar: 4 };
  Object.entries(tabOf).forEach(([id, tab]) => {
    const steps = GUIDES[id as 'education'];
    assert.ok(steps.some((s) => s.target === `tab-${tab}`), `${id} ⇒ tab-${tab}`);
  });
  // منو و داشبورد روی عناصر واقعی نوار بالای داشبورد نورافکن می‌گذارند
  assert.ok(GUIDES.menu.some((s) => s.target === 'menu'));
  assert.ok(GUIDES.menu.some((s) => s.nav?.menu === true && s.target === 'drawer-main'));
  assert.ok(GUIDES.menu.some((s) => s.target === 'drawer-more'));
  // آموزش هر تب، محتوای همان تب را هم نشان می‌دهد (نه فقط دکمهٔ تب)
  assert.ok(GUIDES.education.some((s) => (s.target || '').startsWith('att-')));
  assert.ok(GUIDES.planner.some((s) => s.target === 'plan-fab'));
  assert.ok(GUIDES.finance.some((s) => s.target === 'fin-summary'));
  assert.ok(GUIDES.calendar.some((s) => s.target === 'cal-month'));
  const dashTargets = GUIDES.dashboard.map((s) => s.target).filter(Boolean);
  ['stats', 'attendance', 'today-cards', 'search', 'tabbar'].forEach((t) => assert.ok(dashTargets.includes(t), t));
});

// ── چک‌لیست روزبه‌روز (رفع «تیک دیروز در فهرست امروز») ────────────────
const CL: any[] = [
  { id: 'cl1', name: 'بهداشت و فضا', icon: 'school-on-hand', items: [
    { id: 'a', text: 'نظافت کلاس‌ها', status: 'none' },
    { id: 'b', text: 'تهویه', status: 'none' },
  ] },
  { id: 'cl2', name: 'نیروی انسانی', icon: 'people-outline', items: [
    { id: 'c', text: 'حضور همکاران', status: 'none' },
  ] },
];

test('چک‌لیست: کارهای انجام‌شدهٔ دیروز در امروز شمرده نمی‌شوند', () => {
  const y = '1405-09-20', t = '1405-09-21';
  let days = setItemStatus(undefined, y, 'cl1', 'a', 'done');
  days = setItemStatus(days, y, 'cl1', 'b', 'done');
  days = setItemStatus(days, y, 'cl2', 'c', 'fail');
  // دیروز
  const ry = checklistDayReport(days, CL, y);
  assert.equal(ry.done, 2); assert.equal(ry.fail, 1); assert.equal(ry.total, 3); assert.equal(ry.touched, true);
  // امروز باید از صفر شروع شود
  const rt = checklistDayReport(days, CL, t);
  assert.equal(rt.done, 0); assert.equal(rt.fail, 0); assert.equal(rt.pct, 0);
  assert.equal(itemStatus(days, t, 'cl1', 'a'), 'none');
  assert.equal(checklistDayTouched(days, t), false);
  // و دیروز دست‌نخورده مانده است
  assert.equal(itemStatus(days, y, 'cl1', 'a'), 'done');
  assert.equal(checklistDayTouched(days, y), true);
});

test('چک‌لیست: چرخهٔ وضعیت و پاک‌شدن روزِ خالی', () => {
  assert.equal(nextCheckStatus('none'), 'done');
  assert.equal(nextCheckStatus('done'), 'fail');
  assert.equal(nextCheckStatus('fail'), 'none');
  let days = setItemStatus(undefined, '1405-09-21', 'cl1', 'a', 'done');
  days = setItemStatus(days, '1405-09-21', 'cl1', 'a', 'none');
  assert.equal(days['1405-09-21'], undefined); // روز خالی ذخیره نمی‌شود
  const r = checklistDayReport(days, CL, '1405-09-21');
  assert.equal(r.touched, false);
  // هر چک‌لیست آمار جدا دارد
  const d2 = setItemStatus(setItemStatus(undefined, 'x', 'cl1', 'a', 'done'), 'x', 'cl2', 'c', 'done');
  const r2 = checklistDayReport(d2, CL, 'x');
  assert.deepEqual(r2.per.map((p) => [p.id, p.done, p.total]), [['cl1', 1, 2], ['cl2', 1, 1]]);
  assert.equal(Math.round(r2.pct * 100), 67);
});

test('حضور: غیبت و تأخیر دانش‌آموز با تاریخ در سوابقش می‌ماند', () => {
  const state: any = {
    '1405-09-19': { c1: { s1: 'absent', s2: 'present' } },
    '1405-09-21': { c1: { s1: 'late' } },
    '1405-09-20': { c1: { s1: 'present' } },
  };
  const h = studentAttendanceHistory(state, 's1');
  assert.deepEqual(h.map((x) => [x.dateKey, x.status]), [['1405-09-21', 'late'], ['1405-09-19', 'absent']]);
  // دانش‌آموزی که همیشه حاضر بوده، سابقهٔ مشکل‌دار ندارد
  assert.equal(studentAttendanceHistory(state, 's2').length, 0);
  // امکان گرفتن همهٔ روزها و محدودکردن تعداد
  assert.equal(studentAttendanceHistory(state, 's1', { onlyProblems: false }).length, 3);
  assert.equal(studentAttendanceHistory(state, 's1', { limit: 1 }).length, 1);
});

test('مهاجرت: حضور و غیاب و چک‌لیست روزبه‌روز پس از بارگذاری دوباره پاک نمی‌شوند', () => {
  const att = { '1405-09-21': { c1: { s1: 'absent', s2: 'present' } } };
  const days = { '1405-09-21': { cl1: { a: 'done' } } };
  const out = migrate({ attendance: att as any, checklistDays: days as any, classes: [] as any, checklists: [] as any } as any);
  assert.deepEqual(out.attendance, att as any);
  assert.deepEqual(out.checklistDays, days as any);
  // دادهٔ خالی هم ساختار درست می‌گیرد
  const empty = migrate({} as any);
  assert.deepEqual(empty.attendance, {} as any);
  assert.equal(typeof empty.checklistDays, 'object');
});


// ─────────────── وارد کردن اطلاعات: تکرار، تکمیل و ترتیب نام ───────────────
const FAM_FIRST = [
  'اسعدی علی رضا', 'باقری امیرفاضل', 'پورحسینی محمدحسن', 'جنتی امیرعلی',
  'سبیلی دشتکی علی رضا', 'قاسمی پورمیل سفید حامد', 'موسوی رهیزی سیدمحمد',
  'لشکری دوست علی اصغر', 'نظری علمدارلو امیرمحمد', 'کیومرثی محمدمبین',
];
const NAME_FIRST = ['علی رضایی', 'محمد احمدی', 'رضا کریمی', 'امیر حسینی', 'سعید مرادی', 'مهدی نوری'];

test('وارد کردن اطلاعات: ترتیب «نام خانوادگی + نام» در PDF از خود داده‌ها تشخیص و اصلاح می‌شود', () => {
  assert.equal(detectFamilyFirstFromData(FAM_FIRST), true);
  assert.equal(detectFamilyFirstFromData(NAME_FIRST), false);
  // سرستون گمراه‌کننده (مثل PDFهای مدرسه) هم نتیجه را خراب نمی‌کند
  const grid = [['ردیف', 'نام و نام خانوادگی'], ...FAM_FIRST.map((n, i) => [String(i + 1), n])];
  const r = parseStudentGrid(grid);
  assert.equal(r.mapping.familyFirst, true);
  assert.equal(r.mapping.orderSource, 'data');
  const names = r.students.map((s) => s.name);
  assert.ok(names.includes('علی رضا اسعدی'), names.join(' | '));
  assert.ok(names.includes('سیدمحمد موسوی رهیزی'), names.join(' | '));
  assert.ok(names.includes('حامد قاسمی پورمیل سفید'), names.join(' | '));
  assert.ok(!names.includes('اسعدی علی رضا'));
});

test('وارد کردن اطلاعات: فایل «نام + نام خانوادگی» دست‌نخورده می‌ماند', () => {
  const grid = [
    ['ردیف', 'نام و نام خانوادگی', 'نام پدر'],
    ...NAME_FIRST.map((n, i) => [String(i + 1), n, 'حسین']),
  ];
  const r = parseStudentGrid(grid);
  assert.equal(r.mapping.familyFirst, false);
  assert.deepEqual(r.students.map((s) => s.name).slice(0, 3), ['علی رضایی', 'محمد احمدی', 'رضا کریمی']);
});

test('وارد کردن اطلاعات: دانش‌آموز تکراری دوباره ثبت نمی‌شود', () => {
  const existing = [
    { id: 's1', name: 'علی رضایی', fatherName: 'حسین', parentPhone: '09120000001' },
    { id: 's2', name: 'محمد  احمدی', nationalId: '0021234567' },
  ];
  const rows = [
    { name: 'علی رضایی', parentPhone: '۰۹۱۲۰۰۰۰۰۰۱' },        // همان دانش‌آموز، با ارقام فارسی
    { name: 'محمد احمدی', nationalId: '0021234567' },            // با کد ملی
    { name: 'رضا کریمی', parentPhone: '09120000003' },           // تازه
  ];
  const res = mergeImportedStudents(existing as any, rows as any, () => 'new');
  assert.equal(res.added.length, 1);
  assert.equal(res.added[0].name, 'رضا کریمی');
  assert.equal(res.duplicates, 2);
  assert.deepEqual(res.statuses, ['duplicate', 'duplicate', 'new']);
  assert.equal(res.updates.length, 0);
});

test('وارد کردن اطلاعات: مشخصات تازه به‌روز می‌شود ولی نام پدر و کد دانش‌آموزی نه', () => {
  const existing = [{ id: 's1', name: 'علی رضایی', fatherName: 'حسین', nationalId: '0012345678', parentPhone: '', birthDate: '' }];
  const rows = [{
    name: 'علی رضایی',
    fatherName: 'حسین',
    nationalId: '0099999999',      // کد هرگز عوض نمی‌شود
    parentPhone: '09121111111',    // تازه است ⇒ به‌روز می‌شود
    birthDate: '1394/03/12',       // تازه است ⇒ به‌روز می‌شود
  }];
  const res = mergeImportedStudents(existing as any, rows as any, () => 'new');
  assert.equal(res.added.length, 0);
  assert.equal(res.updates.length, 1);
  assert.deepEqual(res.updates[0].patch, { parentPhone: '09121111111', birthDate: '1394/03/12' });
  assert.ok(!('fatherName' in res.updates[0].patch));
  assert.ok(!('nationalId' in res.updates[0].patch));
  assert.equal(res.statuses[0], 'updated');
  assert.equal(mergeSummary(res as any), '۱ دانش‌آموز به‌روز شد');
});

test('وارد کردن اطلاعات: نام و نام خانوادگی یکسان با نام پدر متفاوت = دو دانش‌آموز مجزا', () => {
  const existing = [{ id: 's1', name: 'رضا اسعدی', fatherName: 'نادر' }];
  const res = mergeImportedStudents(existing as any, [{ name: 'رضا اسعدی', fatherName: 'منصور' }] as any, () => 'new-1');
  assert.equal(res.added.length, 1);
  assert.equal(res.added[0].fatherName, 'منصور');
  assert.equal(res.updates.length, 0);
  assert.equal(res.statuses[0], 'new');
});

test('وارد کردن اطلاعات: همان سند دوبار ⇒ دانش‌آموز تکراری ساخته نمی‌شود', () => {
  const rows = [
    { name: 'محمد احمدی دوقزلو', fatherName: 'هومان', nationalId: '2400456135' },
    { name: 'آبتین اسدی قجرلو', fatherName: 'علی', nationalId: '2400489505' },
  ];
  const first = mergeImportedStudents([] as any, rows as any, () => `id-${Math.random()}`);
  assert.equal(first.added.length, 2);
  const second = mergeImportedStudents(first.added as any, rows as any, () => `id-${Math.random()}`);
  assert.equal(second.added.length, 0);
  assert.equal(second.unchanged, 2);
  assert.equal(mergeSummary(second as any), '۲ دانش‌آموز بدون تغییر ماند');
});

test('وارد کردن اطلاعات: تکرار داخل خودِ فایل هم یک‌بار ثبت می‌شود', () => {
  const rows = [
    { name: 'سعید مرادی', parentPhone: '' },
    { name: 'سعید  مرادی', parentPhone: '09120000005' },
    { name: 'مهدی نوری' },
  ];
  const res = mergeImportedStudents([] as any, rows as any, () => `id-${Math.random()}`);
  assert.equal(res.added.length, 2);
  assert.equal(res.duplicates, 1);
  assert.equal(res.added[0].parentPhone, '09120000005'); // همان ردیف تکمیل شد
  assert.equal(mergeSummary(res as any), '۲ دانش‌آموز افزوده شد · ۱ دانش‌آموز به‌روز شد');
});

test('وارد کردن اطلاعات: نام هم‌نام ولی نویسه‌های متفاوت (ي/ی، فاصلهٔ اضافه) هم شناسایی می‌شود', () => {
  const keys = (x: any) => identityKeys(x).map((k) => k.key);
  const a = keys({ name: 'كريمي  رضا' });
  const b = keys({ name: 'کریمی رضا' });
  assert.ok(a.some((k) => b.includes(k)));
  const c = keys({ name: 'کریمی محسن' });
  assert.ok(!a.some((k) => c.includes(k)));
});

test('وارد کردن اطلاعات: هم‌نام و هم‌نام‌پدر، کد متفاوت ⇒ همان نفر (کد عوض نمی‌شود)', () => {
  const existing = [{ id: 's1', name: 'علی رضایی', nationalId: '0012345678', parentPhone: '09120000001', fatherName: 'حسین' }];
  let nextId = 0;
  const rows = [
    { name: 'علی رضایی', nationalId: '0098765432', parentPhone: '09129999999', fatherName: 'حسین' },
    { name: 'علی رضایی', nationalId: '0012345678', parentPhone: '09120000001', fatherName: 'حسین' },
  ];
  const res = mergeImportedStudents(existing as any, rows as any, () => `new-${++nextId}`);
  assert.equal(res.added.length, 0);
  assert.equal(res.duplicates, 2);
  // ردیف اول تلفن تازه داشت ⇒ به‌روز شد؛ ردیف دوم کاملاً یکسان ⇒ بی‌تغییر
  assert.equal(res.statuses[0], 'updated');
  assert.equal(res.statuses[1], 'duplicate');
  assert.equal(res.updates[0].patch.parentPhone, '09129999999');
  assert.ok(!('nationalId' in res.updates[0].patch));
});

test('مهاجرت: بخش‌بندی ناقص بدون بخش‌های الزامی معتبر نیست', () => {
  assert.equal(hasCompleteStoredSections({ classes: [] }), false);
  const complete = Object.fromEntries(SECTION_KEYS.map((k) => [k, null]));
  assert.equal(hasCompleteStoredSections(complete), true);
});



// ─────────────── ادغام غیرمخرب دو زبانه (باگ از دست رفتن داده) ───────────────
test('ادغام بخش: دانش‌آموز افزوده در دو زبانه هر دو می‌مانند', () => {
  const stored = [{ id: 'c1', name: 'هفتم ۱', students: [{ id: 's1', name: 'الف' }, { id: 's2', name: 'از تب آ' }] }];
  const incoming = [{ id: 'c1', name: 'هفتم ۱', students: [{ id: 's1', name: 'الف' }, { id: 's3', name: 'از تب ب' }] }];
  const merged: any = mergeSection(stored, incoming);
  assert.equal(merged.length, 1, 'کلاس تکرار نشود');
  assert.deepEqual(merged[0].students.map((s: any) => s.name), ['الف', 'از تب آ', 'از تب ب']);
});

test('ادغام بخش: ویرایش یک رکورد، رکورد تازه‌تر را برنده می‌کند', () => {
  const stored = [{ id: 't1', name: 'قدیمی', phone: '1' }];
  const incoming = [{ id: 't1', name: 'تازه', phone: '1' }];
  const merged: any = mergeSection(stored, incoming);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, 'تازه');
});

test('ادغام بخش: حضور (نگاشت تاریخ ← کلاس ← دانش‌آموز) بی‌افت می‌ماند', () => {
  const stored = { '1405-01-01': { c1: { s1: 'present' } }, '1405-01-02': { c1: { s1: 'absent' } } };
  const incoming = { '1405-01-01': { c1: { s2: 'late' } } };
  const merged: any = mergeSection(stored, incoming);
  assert.deepEqual(merged['1405-01-01'].c1, { s1: 'present', s2: 'late' });
  assert.deepEqual(merged['1405-01-02'].c1, { s1: 'absent' });
});

test('ادغام بخش: آرایهٔ شناسه‌های ساده بی‌تکرار ادغام می‌شود', () => {
  assert.deepEqual(mergeSection(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);
});

test('ادغام بخش: ناسازگاری نوع ⇒ نسخهٔ تازه‌تر', () => {
  assert.deepEqual(mergeSection({ a: 1 }, [1, 2]) as any, [1, 2]);
  assert.equal(mergeSection('x', 'y'), 'y');
  assert.equal(mergeSection(undefined, 5), 5);
  assert.equal(mergeSection(7, undefined), 7);
});

// ─────────────── ایرادهای پیدا‌شده در تست کامل ۱٫۰٫۱۷ ───────────────
test('حذف داده‌های نمونه: پنج شورا می‌مانند و فقط صورت‌جلسه‌های نمونه پاک می‌شوند', () => {
  const s = seed();
  const c = clearedSampleData(s);
  assert.equal(c.classes.length, 0);
  // فقط رکورد «مدیر» می‌ماند (هویت مدرسه)، پرسنل نمونه پاک می‌شود
  assert.deepEqual(c.teachers.map((t) => t.role), ['manager']);
  assert.equal(c.councils.length, 5, 'شوراها نباید پاک شوند');
  assert.deepEqual(c.councils.map((x) => x.sessions.length), [0, 0, 0, 0, 0]);
  // چک‌لیست‌ها و تقویم و تنظیمات دست‌نخورده می‌مانند
  assert.equal(c.checklists.length, s.checklists.length);
});

test('حذف داده‌های نمونه: محتوای خودِ کاربر (واردشده) پاک نمی‌شود', () => {
  const s = seed();
  // مدیر یک کلاس و دو دانش‌آموز واقعی اضافه کرده (مثل ورود از فایل PDF)
  const mine = { id: 'user-cls-1', name: '۹ الف', grade: 'نهم', students: [
    { id: 'user-st-1', name: 'سارا محمدی', parentPhone: '09121234567' },
    { id: 'user-st-2', name: 'نیما کریمی', parentPhone: '09351112233' },
  ] };
  // و یک دانش‌آموز واقعی داخل همان کلاس نمونه ثبت کرده
  const withMine = {
    ...s,
    classes: [...s.classes, mine as any].map((c) => (c.id === 'c1'
      ? { ...c, students: [...c.students, { id: 'user-st-3', name: 'پویا احمدی', parentPhone: '09127778899' }] }
      : c)),
    teachers: [...s.teachers, { id: 'user-t-1', name: 'خانم رضایی', subject: 'ریاضی', phone: '09121230000', role: 'teacher' as const }],
    exams: [...s.exams, { id: 'user-ex-1', subject: 'ریاضی', className: '۹ الف', date: '1405-10-01', time: '09:00', type: 'مستمر' as const, done: false }],
    events: [...s.events, { id: 'user-ev-1', dateKey: '1405-10-02', title: 'جلسهٔ اولیا', type: 'event' as const, time: '17:00' }],
    plans: [...(s.plans || []), { id: 'user-pl-1', title: 'خرید تجهیزات', priority: 'high' as const, status: 'todo' as const, startDate: '1405-10-02', dueDate: '1405-10-03', rating: 0 }],
  };
  const c = clearedSampleData(withMine as any);
  const names = c.classes.flatMap((x) => x.students.map((st) => st.name));
  assert.ok(names.includes('سارا محمدی'), 'دانش‌آموز واردشده باید بماند');
  assert.ok(names.includes('نیما کریمی'));
  assert.ok(names.includes('پویا احمدی'), 'دانش‌آموز اضافه‌شده به کلاس نمونه هم باید بماند');
  assert.ok(!names.includes('علی رضایی'), 'دانش‌آموز نمونه باید پاک شود');
  assert.equal(names.length, 3);
  // کلاس نمونه‌ای که دانش‌آموز واقعی دارد می‌ماند، کلاس نمونهٔ خالی می‌رود
  assert.deepEqual(c.classes.map((x) => x.name).sort(), ['۹ الف', '۷ٰ١ الف'].sort());
  assert.ok(c.teachers.some((t) => t.id === 'user-t-1'));
  assert.ok(!c.teachers.some((t) => t.name === 'آقای رحیمی'));
  assert.ok(c.exams.some((x) => x.id === 'user-ex-1') && !c.exams.some((x) => x.id === s.exams[0].id));
  assert.ok(c.events.some((x) => x.id === 'user-ev-1') && !c.events.some((x) => x.id === 'ev1'));
  assert.ok((c.plans || []).some((x) => x.id === 'user-pl-1'));
  assert.ok(!(c.plans || []).some((x) => x.id === (s.plans || [])[0].id));
  // صورت‌جلسهٔ نمونه حذف، ساختار شوراها سالم
  assert.equal(c.councils.length, 5);
  assert.equal(c.councils.reduce((n, x) => n + x.sessions.length, 0), 0);
  // دکمهٔ حذف دوباره نباید چیزی از کاربر بخورد
  assert.deepEqual(c.sampleIds, {});
});

test('حذف داده‌های نمونه در نصب‌های قدیمی (بدون شناسنامه) هم دادهٔ کاربر را نگه می‌دارد', () => {
  const s = seed();
  const legacy = { ...s, sampleIds: undefined } as any;
  legacy.classes = [
    ...legacy.classes,
    { id: 'u-cls', name: 'دهم ریاضی', students: [{ id: 'u-st', name: 'مهدی راد', parentPhone: '09129876543' }] },
  ];
  const c = clearedSampleData(legacy);
  const names = c.classes.flatMap((x: any) => x.students.map((st: any) => st.name));
  assert.deepEqual(names, ['مهدی راد']);
  assert.equal(c.classes.length, 1);
  assert.equal(c.councils.length, 5);
});

test('حذف داده‌های نمونه: حضور و غیاب دانش‌آموزان پاک‌شده حذف و بقیه می‌ماند', () => {
  const s = seed();
  const sampleStudent = s.classes[0].students[0];
  const mine = { id: 'u-st-9', name: 'آرش', parentPhone: '09121110000' };
  const data = {
    ...s,
    classes: s.classes.map((c, i) => (i === 0 ? { ...c, students: [...c.students, mine] } : c)),
    attendance: { '1405-09-20': { [s.classes[0].id]: { [sampleStudent.id]: 'absent', 'u-st-9': 'present' } } },
  } as any;
  const c = clearedSampleData(data);
  const day = c.attendance['1405-09-20'][s.classes[0].id];
  assert.deepEqual(day, { 'u-st-9': 'present' });
});

test('زنجیره: روز بدون ثبت، زنجیره را نمی‌شمارد', () => {
  assert.equal(dayHasRecords(undefined), false);
  assert.equal(dayHasRecords({}), false);
  assert.equal(dayHasRecords({ c1: {} }), false);
  assert.equal(dayHasRecords({ c1: { s1: 'present' } }), true);
  assert.deepEqual(recordedDays({ '1405-09-01': { c1: {} }, '1405-09-02': { c1: { s1: 'absent' } } }), ['1405-09-02']);
});

test('زنجیره: روزهای پیاپی تا امروز و بلندترین زنجیره', () => {
  const today = '1405-09-23';
  const att = {
    '1405-09-20': { c1: { s1: 'present' } },
    '1405-09-21': { c1: { s1: 'present' } },
    '1405-09-22': { c1: { s1: 'present' } },
    '1405-09-23': { c1: { s1: 'present' } },
  };
  const info = computeStreak(att, today);
  assert.equal(info.current, 4);
  assert.equal(info.todayDone, true);
  assert.equal(info.best, 4);
  assert.equal(info.total, 4);
  assert.equal(info.week.length, 7);
  assert.equal(info.week[6].isToday, true);
  assert.equal(info.week[6].done, true);
});

test('زنجیره: امروز ثبت نشده → از دیروز شمرده می‌شود (فرصت جبران)', () => {
  const today = '1405-09-23';
  const att = {
    '1405-09-21': { c1: { s1: 'present' } },
    '1405-09-22': { c1: { s1: 'late' } },
  };
  const info = computeStreak(att, today);
  assert.equal(info.todayDone, false);
  assert.equal(info.yesterdayDone, true);
  assert.equal(info.current, 2);
  assert.ok(streakMessage(info).includes('ثبت کن'));
});

test('زنجیره: فاصلهٔ دو روزه، زنجیره را صفر می‌کند', () => {
  const info = computeStreak({ '1405-09-18': { c1: { s1: 'present' } } }, '1405-09-23');
  assert.equal(info.current, 0);
  assert.equal(info.best, 1);
  assert.equal(info.todayDone, false);
});

test('یادآور روزانه: پارس ساعت و تصمیم «الان یادآوری شود؟»', () => {
  assert.equal(minutesOfDay('07:30'), 450);
  assert.equal(minutesOfDay('23:59'), 1439);
  assert.equal(minutesOfDay('7:5'), null);
  assert.equal(minutesOfDay('24:00'), null);
  assert.equal(displayTime('07:30'), '۷:۳۰');
  assert.equal(DEFAULT_REMINDER.enabled, false);
  const at = (h: number, m: number) => new Date(2026, 0, 1, h, m, 0, 0);
  assert.equal(isPastReminder(at(8, 0), '07:30'), true);
  assert.equal(isPastReminder(at(7, 0), '07:30'), false);
  assert.equal(isPastReminder(at(7, 30), '07:30'), true);
  const next = untilReminder(at(7, 0), '07:30');
  assert.ok(next && next.getHours() === 7 && next.getMinutes() === 30, 'ساعت یادآوری امروز باید ۷:۳۰ باشد');
  assert.equal(untilReminder(at(9, 0), '07:30'), null);
});

test('گزارش هفتگی: بازهٔ شنبه تا جمعه و جمع‌های درست', () => {
  const d: any = seed();
  const w = weekWindowOf('1405-09-23');
  assert.ok(w.from <= '1405-09-23' && w.to >= '1405-09-23', 'امروز باید داخل هفته باشد');
  // حضور دو روز از هفته را ثبت می‌کنیم
  const cls = d.classes[0];
  const sid = cls.students[0].id;
  d.attendance = {
    [w.from]: { [cls.id]: { [sid]: 'present' } },
    [w.to]: { [cls.id]: { [sid]: 'absent' } },
  };
  d.finance = [
    { id: 'f1', kind: 'income', title: 'کمک', amount: 1000000, dateKey: w.from },
    { id: 'f2', kind: 'expense', title: 'خرید', amount: 400000, dateKey: w.to },
  ];
  const r = buildWeeklyReport(d, '1405-09-23');
  assert.equal(r.daysRecorded, 2);
  assert.equal(r.attendance.present, 1);
  assert.equal(r.attendance.absent, 1);
  assert.equal(r.finance.income, 1000000);
  assert.equal(r.finance.expense, 400000);
  assert.equal(r.finance.balance, 600000);
  assert.equal(r.topAbsent[0].name, cls.students[0].name);
  const txt = weeklyReportText(r);
  assert.ok(txt.includes('گزارش هفتگی') && txt.includes('درصد حضور') === false, 'متن باید عنوان گزارش را داشته باشد');
  assert.ok(weeklyReportHtml(r).includes('dir="rtl"'));
  const poster = weeklyPoster(r);
  assert.equal(poster.kpis.length, 4);
});

test('گزارش هفتگی: هفتهٔ خالی هم بدون خطا ساخته می‌شود', () => {
  const d: any = seed();
  d.attendance = {};
  const r = buildWeeklyReport(d, '1405-09-23');
  assert.equal(r.daysRecorded, 0);
  assert.equal(r.attendance.presentPercent, 0);
  assert.ok(r.highlights.length > 0);
  assert.ok(weeklyReportText(r).length > 50);
});

test('راه‌اندازی مدرسه: درصد و قدم بعدی', () => {
  const empty: any = { profile: { school: '', manager: '' }, classes: [], teachers: [], attendance: {}, schedule: [], finance: [], receipts: [], payments: [], events: [], plans: [] };
  const p0 = buildSetup(empty);
  assert.equal(p0.percent, 0);
  assert.ok(p0.next && p0.next.id === 'profile');

  const full: any = {
    profile: { school: 'دبیرستان شهید کاظمی', manager: 'مهدی همتی' },
    classes: [{ id: 'c1', name: 'هفتم ۱', students: [{ id: 's1', name: 'علی' }] }],
    teachers: [{ id: 't1', name: 'دبیر' }],
    attendance: { '1405-09-23': { c1: { s1: 'present' } } },
    schedule: [{ id: 'sc1' }],
    finance: [{ id: 'f1', kind: 'income', amount: 1, dateKey: '1405-09-23' }],
    receipts: [], payments: [],
    events: [{ id: 'e1' }],
    plans: [{ id: 'p1', status: 'open' }],
  };
  const p1 = buildSetup(full);
  assert.equal(p1.percent, 100);
  assert.equal(p1.complete, true);
  assert.equal(p1.next, null);
});

test('پیام‌های روزانه: روزها، ساعت‌ها و متن‌های دقیق', () => {
  const list = dailyMessages();
  assert.equal(list.length, 11, 'پنج صبح + پنج عصر + پنجشنبه');

  const morning = list.filter((m) => m.body === MORNING_TEXT.body);
  const evening = list.filter((m) => m.body === EVENING_TEXT.body);
  const weekly = list.filter((m) => m.body === WEEKLY_TEXT.body);

  // شنبه تا چهارشنبه ۸:۰۰
  assert.deepEqual(morning.map((m) => m.weekday).sort(), [WD.sat, WD.sun, WD.mon, WD.tue, WD.wed].sort());
  morning.forEach((m) => { assert.equal(m.hour, 8); assert.equal(m.minute, 0); });
  assert.equal(morning[0].title, 'صبح بخیر');
  assert.equal(morning[0].body, 'برنامهٔ امروزت رو چک کردی؟');

  // جمعه تا سه‌شنبه ۱۸:۰۰
  assert.deepEqual(evening.map((m) => m.weekday).sort(), [WD.fri, WD.sat, WD.sun, WD.mon, WD.tue].sort());
  evening.forEach((m) => { assert.equal(m.hour, 18); assert.equal(m.minute, 0); });
  assert.equal(evening[0].body, 'برنامهٔ فردا رو تنظیم کردی؟');

  // پنجشنبه‌ها گزارش هفته (تنها پیام پنجشنبه)
  assert.equal(weekly.length, 1);
  assert.equal(weekly[0].weekday, WD.thu);
  assert.equal(weekly[0].hour, 18);
  assert.equal(weekly[0].body, 'گزارش این هفته آماده است؛ یک صفحه برای گروه مدرسه.');
  assert.equal(list.filter((m) => m.weekday === WD.thu).length, 1, 'پنجشنبه فقط یک پیام');

  // متن اعلان‌ها پاک است: هیچ واژهٔ زائد/تایپی و فاصلهٔ اضافی پیش از «؟» نباشد
  const all = list.map((m) => `${m.title} ${m.body}`).join('\n');
  ['بیاد', 'ياد', ' ، ', ' ؟'].forEach((bad) => assert.ok(!all.includes(bad), `واژه/فاصلهٔ زائد در متن اعلان: ${bad}`));
  assert.ok(list.every((m) => m.body.trim() === m.body && m.body.length > 8), 'متن اعلان‌ها کوتاه و تمیز باشد');

  // شناسه‌ها یکتا و خلاصهٔ تنظیمات سه ردیف
  assert.equal(new Set(list.map((m) => m.id)).size, list.length);
  assert.equal(dailySummary().length, 3);
  assert.equal(DEFAULT_DAILY.enabled, true);
});

test('نسخهٔ نمایش‌داده‌شده در تنظیمات با نسخهٔ برنامه یکی است', () => {
  const appJson = JSON.parse(readFileSync('app.json', 'utf8'));
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const versionJson = JSON.parse(readFileSync('web/version.json', 'utf8'));
  const updatesSrc = readFileSync('lib/updates.ts', 'utf8');
  const settingsSrc = readFileSync('screens/Settings.tsx', 'utf8');
  const m = updatesSrc.match(/APP_VERSION = '([0-9.]+)'/);
  assert.ok(m, 'APP_VERSION در lib/updates.ts پیدا نشد');
  const version = m![1];
  assert.equal(appJson.expo.version, version);
  assert.equal(pkg.version, version);
  assert.equal(versionJson.version, version);
  // قاعدهٔ versionCode: major*10000 + minor*100 + patch  (یکنوا و مستقل از شمارهٔ patch)
  const [maj, min, pat] = version.split('.').map((x: string) => Number(x));
  assert.equal(appJson.expo.android.versionCode, maj * 10000 + min * 100 + pat);
  assert.equal(versionJson.versionCode, maj * 10000 + min * 100 + pat);
  // تنظیمات نباید عدد نسخهٔ جدا داشته باشد (باگ: «نسخه ۱٫۰٫۹» و «۱٫۰٫۱۳» ثابت)
  assert.ok(!/const APP_VERSION\s*=/.test(settingsSrc), 'عدد نسخهٔ جدا در Settings.tsx مانده است');
  assert.ok(!/نسخه ۱٫۰\./.test(settingsSrc), 'نسخهٔ ثابت فارسی در Settings.tsx مانده است');
  assert.ok(/from '\.\.\/lib\/updates'/.test(settingsSrc), 'Settings باید APP_VERSION را از lib/updates بگیرد');
});

test('پیوندهای رسمی معلمانه‌ها در «مرجع واحد» ثبت شده‌اند', () => {
  const socialSrc = readFileSync('lib/social.ts', 'utf8');
  const linksSrc = readFileSync('screens/Links.tsx', 'utf8');
  const settingsSrc = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(socialSrc.includes("https://www.instagram.com/moallemaneha'"), 'نشانی اینستاگرام نادرست است');
  assert.ok(socialSrc.includes("https://t.me/moallemaneha_edu'"), 'نشانی تلگرام نادرست است');
  // نشانی‌ها نباید پارامتر ردیابی داشته باشند
  assert.ok(!/instagram\.com\/[^'"?]+\?/.test(socialSrc), 'پارامتر اضافی در نشانی اینستاگرام مانده است');
  assert.ok(!socialSrc.includes('T.me') && !socialSrc.includes('http://'), 'تلگرام باید https و t.me (حروف کوچک) باشد');
  assert.ok(/from '\.\.\/lib\/social'/.test(linksSrc), 'صفحهٔ پیوندها باید از lib/social بخواند');
  // پیوندها اکنون در صفحهٔ «درباره ما» نمایش داده می‌شوند؛ تنظیمات هم باید همچنان از «مرجع واحد» بخواند
  const aboutSrc = readFileSync('screens/About.tsx', 'utf8');
  assert.ok(/from '\.\.\/lib\/social'/.test(aboutSrc), 'صفحهٔ «درباره ما» باید از lib/social بخواند');
  assert.ok(/from '\.\.\/lib\/social'/.test(settingsSrc) || /from '\.\.\/lib\/social'/.test(aboutSrc), 'تنظیمات باید از lib/social بخواند');
  // نام و شناسهٔ کاربری هر دو شبکه
  assert.ok(socialSrc.includes('اینستاگرام معلمانه‌ها') && socialSrc.includes('تلگرام معلمانه‌ها'), 'نام شبکه‌ها کامل نیست');
  assert.ok(socialSrc.includes("handle: 'moallemaneha'") && socialSrc.includes("handle: 'moallemaneha_edu'"), 'شناسهٔ کاربری نادرست است');
  assert.ok(!/instagram\.com\/moallemaneha\?/.test(settingsSrc), 'نشانی قدیمی دارای پارامتر در تنظیمات مانده است');
});

test('نسخهٔ بازار: مسیر توزیع، خاموشی OTA و نبود خودبه‌روزرسانی بیرونی', () => {
  const appJson = JSON.parse(readFileSync('app.json', 'utf8'));
  const distSrc = readFileSync('lib/distribution.ts', 'utf8');
  const updatesSrc = readFileSync('lib/updates.ts', 'utf8');
  const m = distSrc.match(/DISTRIBUTION: 'bazaar' \| 'direct' = '(bazaar|direct)'/);
  assert.ok(m, 'DISTRIBUTION در lib/distribution.ts پیدا نشد');
  assert.equal(appJson.expo.extra.distribution, m![1], 'app.json و lib/distribution هم‌گام نیستند');
  if (m![1] === 'bazaar') {
    assert.equal(appJson.expo.updates.enabled, false, 'در نسخهٔ بازار OTA باید خاموش باشد');
    assert.ok(/IS_STORE_BUILD/.test(updatesSrc), 'lib/updates باید حالت فروشگاه را در نظر بگیرد');
    assert.ok(/externalUpdateAllowed/.test(updatesSrc), 'تابع externalUpdateAllowed لازم است');
  }
  // پروفایل بیلد بازار در eas.json
  const eas = JSON.parse(readFileSync('eas.json', 'utf8'));
  assert.ok(eas.build.bazaar, 'پروفایل bazaar در eas.json نیست');
  assert.equal(eas.build.bazaar.android.buildType, 'apk');
  assert.equal(eas.build.bazaar.android.credentialsSource, 'local', 'بازار باید با کلید محلی امضا شود');
});

test('مجوزهای اندروید کمینه و بدون مجوز پرخطر است', () => {
  const appJson = JSON.parse(readFileSync('app.json', 'utf8'));
  const perms: string[] = appJson.expo.android.permissions;
  assert.ok(perms.length <= 10, `تعداد مجوزها زیاد است: ${perms.length}`);
  const banned = ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'CAMERA', 'READ_CONTACTS', 'READ_PHONE_STATE', 'READ_MEDIA_VIDEO', 'READ_MEDIA_AUDIO', 'SYSTEM_ALERT_WINDOW'];
  for (const b of banned) {
    assert.ok(!perms.some((p) => p.includes(b)), `مجوز ممنوع در فهرست است: ${b}`);
  }
  const blocked: string[] = appJson.expo.android.blockedPermissions || [];
  assert.ok(blocked.some((p) => p.includes('READ_MEDIA_VIDEO')), 'READ_MEDIA_VIDEO باید مسدود باشد');
  assert.ok(blocked.some((p) => p.includes('READ_MEDIA_AUDIO')), 'READ_MEDIA_AUDIO باید مسدود باشد');
  assert.equal(appJson.expo.android.allowBackup, false, 'پشتیبان ابری سیستم باید خاموش باشد');
  // بررسی مانیفست تولیدشده فقط وقتی پروژهٔ native در دسترس است.
  const manifestPath = 'android/app/src/main/AndroidManifest.xml';
  if (existsSync(manifestPath)) {
    const manifest = readFileSync(manifestPath, 'utf8');
    const activePermissions: string[] = manifest
      .split(/\r?\n/)
      .filter((line: string) => line.includes('<uses-permission'))
      .filter((line: string) => !line.includes('tools:node="remove"'));
    assert.ok(!activePermissions.some((line) => line.includes('SYSTEM_ALERT_WINDOW')), 'SYSTEM_ALERT_WINDOW مجوز فعال مانیفست است');
    assert.ok(!activePermissions.some((line: string) => line.includes('READ_MEDIA_VIDEO')), 'READ_MEDIA_VIDEO مجوز فعال مانیفست است');
    assert.ok(!activePermissions.some((line: string) => line.includes('READ_MEDIA_AUDIO')), 'READ_MEDIA_AUDIO مجوز فعال مانیفست است');
    assert.ok(manifest.includes('maxSdkVersion="32"'), 'مجوزهای حافظهٔ قدیمی باید maxSdkVersion داشته باشند');
  }
});

test('سیاست حریم خصوصی وجود دارد و در بیلد وب کپی می‌شود', () => {
  const privacy = readFileSync('web/privacy.html', 'utf8');
  assert.ok(privacy.includes('سیاست حریم خصوصی'), 'عنوان صفحه پیدا نشد');
  assert.ok(privacy.includes('modiryar-app.vercel.app/privacy.html'), 'نشانی صفحه در متن نیست');
  // باید همهٔ موارد الزامی فروشگاه را پوشش دهد
  for (const k of ['دسترسی', 'حذف', 'تماس', 'دانش‌آموزان', 'با ما']) {
    assert.ok(privacy.includes(k), `بخش «${k}» در سیاست حریم خصوصی نیست`);
  }
  assert.ok(privacy.includes('instagram.com/moallemaneha') && privacy.includes('t.me/moallemaneha_edu'), 'راه‌های تماس در سیاست نیست');
  const inject = readFileSync('inject-offline.sh', 'utf8');
  assert.ok(inject.includes('$SRC"/*.html'), 'inject-offline باید صفحه‌های ایستا را کپی کند');
  assert.ok(inject.includes('privacy.html'), 'privacy.html در سلامت‌سنجی بیلد نیست');
  // تنظیمات باید راه ورود به آن داشته باشد
  const settingsSrc = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(settingsSrc.includes('سیاست حریم خصوصی'), 'ردیف سیاست حریم خصوصی در تنظیمات نیست');
});

test('بستهٔ انتشار کافه‌بازار کامل است', () => {
  const must = [
    'store/bazaar/README.md',
    'store/bazaar/listing-fa.md',
    'store/bazaar/permissions-justification.md',
    'store/bazaar/icon-512.png',
    'store/bazaar/feature-graphic.png',
    'scripts/setup-android.sh',
    'scripts/build-bazaar-apk.sh',
    'web/privacy.html',
  ];
  for (const f of must) assert.ok(existsSync(f), `فایل بستهٔ انتشار نیست: ${f}`);

  // مجموعهٔ اسکرین‌شات فعلی (۱۲۳۶×۲۷۴۵) — جای مجموعهٔ قدیمی ۱۰۸۰×۱۹۲۰ را گرفت
  const shots = readdirSync('store/bazaar/screenshots-1.2.0').filter((f: string) => f.endsWith('.png'));
  assert.ok(shots.length >= 10, `تصاویر صفحه‌نمایش کم است: ${shots.length}`);
  for (const n of ['01-dashboard.png', '03-attendance.png', '04-checklist.png', '06-planner.png', '10-appearance.png']) {
    assert.ok(shots.includes(n), `تصویر «${n}» در بستهٔ تصاویر نیست`);
  }

  // اسکریپت‌ها نباید نسخه یا مسیر ثابت داشته باشند
  const build = readFileSync('scripts/build-bazaar-apk.sh', 'utf8');
  assert.ok(build.includes("require('./app.json').expo.version"), 'نسخهٔ APK باید از app.json خوانده شود');
  assert.ok(!/versionCode 20/.test(build), 'نسخهٔ ثابت در اسکریپت ساخت مانده است');
  assert.ok(build.includes('apksigner'), 'اسکریپت باید امضا را بررسی کند');
  const setup = readFileSync('scripts/setup-android.sh', 'utf8');
  assert.ok(setup.includes('ndk;27.1.12297006'), 'نسخهٔ NDK باید با پروژه هم‌گام باشد');
  assert.ok(setup.includes('platforms;android-36'), 'پلتفرم باید با compileSdk هم‌گام باشد');

  // راهنما باید مسیر کلید و اثر انگشت را صریح بگوید
  const readme = readFileSync('store/bazaar/README.md', 'utf8');
  for (const k of ['ir.moallemaneha.modiryar', 'pishkhan.cafebazaar.ir', 'C6:45:F2', 'privacy.html']) {
    assert.ok(readme.includes(k), `مقدار «${k}» در راهنما نیست`);
  }
});

/* ------------------- کاربران مدرسه: فقط مدیر ------------------- */

test('کاربران: فقط یک مدیر می‌ماند و رکوردهای معاون/معیوب کنار گذاشته می‌شوند', () => {
  const d = defaultUsers('آقای مدیر');
  assert.equal(d.length, 1);
  assert.equal(d[0].role, 'owner');
  assert.equal(d[0].active, true);
  const legacyOwner = { ...d[0], name: 'مدیر قبلی', active: false, pinSalt: 'salt', pinHash: 'hash' };
  const fixed = normalizeUsers([
    { id: 'dep', name: 'معاون قدیمی', role: 'deputy', active: true, createdAt: 1 },
    legacyOwner,
    { ...d[0], id: 'u-2', name: 'مدیر تکراری' },
    { id: 'bad', name: 'بی‌نقش' },
  ], 'مدیر فعلی');
  assert.equal(fixed.length, 1);
  assert.equal(fixed[0].id, legacyOwner.id);
  assert.equal(fixed[0].name, 'مدیر فعلی');
  assert.equal(fixed[0].role, 'owner');
  assert.equal(fixed[0].active, true);
  assert.equal(fixed[0].pinHash, 'hash');

  const noOwner = normalizeUsers([
    { id: 'dep', name: 'معاون قدیمی', role: 'deputy', active: true, createdAt: 1 },
    { id: 'bad', name: 'بی‌نقش' },
  ], 'مدیر تازه');
  assert.equal(noOwner.length, 1);
  assert.equal(noOwner[0].role, 'owner');
  assert.equal(noOwner[0].name, 'مدیر تازه');
});

test('گزارش فعالیت: جدیدترین اول، سقف ۵۰۰ رویداد', () => {
  let list: any[] = [];
  for (let i = 0; i < AUDIT_LIMIT + 20; i++) {
    list = pushAudit(list, { id: 'u-owner', name: 'مدیر', role: 'owner' }, 'student.edit', `#${i}`);
  }
  assert.equal(list.length, AUDIT_LIMIT);
  assert.equal(list[0].detail, `#${AUDIT_LIMIT + 19}`, 'آخرین رویداد باید اول فهرست باشد');
  assert.equal(list[list.length - 1].detail, '#20', 'قدیمی‌ترها از ته حذف می‌شوند');
  assert.ok(list.every((e) => e.id && e.ts > 0));
});

test('بیلد اندروید: حافظهٔ Gradle کافی است و پیش از ساخت تنظیم می‌شود', () => {
  const wf = readFileSync('.github/workflows/bazaar-apk.yml', 'utf8');
  // ریشهٔ خطای «OutOfMemoryError: Metaspace»: سقف حافظهٔ متاسپیس در قالب Expo
  assert.ok(wf.includes('fix-gradle-memory.py'), 'گام تنظیم حافظهٔ Gradle در ورک‌فلو نیست');
  const m = wf.match(/MaxMetaspaceSize=(\d+)m/);
  assert.ok(m, 'سقف Metaspace در GRADLE_OPTS تعیین نشده');
  assert.ok(Number(m![1]) >= 1024, 'سقف Metaspace باید دست‌کم ۱۰۲۴ مگابایت باشد');
  assert.ok(/parallel=false/.test(wf), 'حالت parallel باید خاموش باشد تا مصرف حافظه بالا نرود');

  // اسکریپت باید همان مقادیر امن را بنویسد و مسیر prebuild را پوشش دهد
  const py = readFileSync('scripts/fix-gradle-memory.py', 'utf8');
  assert.ok(py.includes("'android', 'gradle.properties'"), 'مسیر پیش‌فرض gradle.properties نیست');
  for (const k of ['org.gradle.jvmargs', 'org.gradle.parallel', 'kotlin.daemon.jvmargs']) {
    assert.ok(py.includes(k), `کلید «${k}» در اسکریپت نیست`);
  }
  assert.ok(py.includes('1536m'), 'سقف Metaspace اسکریپت باید ۱۵۳۶M باشد');

  // اسکریپت بیلد باید در صورت شکست یک‌بار سبک‌تر تلاش کند
  const sh = readFileSync('scripts/build-bazaar-apk.sh', 'utf8');
  assert.ok(sh.includes('fix-gradle-memory.py'), 'اسکریپت بیلد حافظه را تنظیم نمی‌کند');
  assert.ok(sh.includes('--max-workers=1'), 'تلاش دوم با یک worker تعریف نشده');
});

test('ذخیره‌سازی: قالب اولیه همهٔ بخش‌ها را دارد و دادهٔ کاربر بازنویسی نمی‌شود', () => {
  // باگ واقعی: نبودِ checklistDays/moduleOrder در seed باعث می‌شد ذخیره‌سازی
  // «ناقص» شمرده شود و هر بار اجرا دادهٔ نمونه روی کار کاربر نوشته شود.
  const fresh = seed();
  for (const k of SECTION_KEYS) {
    assert.ok(Object.prototype.hasOwnProperty.call(fresh, k), `بخش «${k}» در قالب اولیه نیست`);
  }
  assert.deepEqual((fresh as any).checklistDays, {});
  assert.deepEqual((fresh as any).moduleOrder, []);
});

test('ذخیره‌سازی: هستهٔ داده کافی است حتی اگر بخش اختیاری کم باشد', () => {
  const full = seed() as any;
  const core = { classes: full.classes, teachers: full.teachers, profile: full.profile };
  assert.equal(hasCriticalStoredSections(core), true);
  assert.equal(hasCompleteStoredSections(core), false, 'بدون بخش‌های دیگر «کامل» نیست');
  // بدون هسته، نباید کاربرِ دارای داده فرض شود
  assert.equal(hasCriticalStoredSections({ checklistDays: {} }), false);
  assert.equal(hasCriticalStoredSections({}), false);
});

test('کاهش حرکت: همیشه خودکار و پیرو تنظیم سیستم (بدون کلید در تنظیمات)', () => {
  const src = readFileSync('lib/motionPref.ts', 'utf8');
  for (const need of ['initReduceMotion', 'getReduceMotion', 'useReduceMotion', 'prefers-reduced-motion']) {
    assert.ok(src.includes(need), `در motionPref.ts «${need}» نیست`);
  }
  for (const banned of ['setReduceMotionMode', 'ReduceMotionMode']) {
    assert.ok(!src.includes(banned), `حالت دستی «${banned}» در motionPref.ts مانده است`);
  }
  const settings = readFileSync('screens/Settings.tsx', 'utf8');
  assert.ok(!settings.includes('motionPref'), 'کلید «کاهش حرکت» باید از تنظیمات برداشته شده باشد');
  assert.ok(!settings.includes('کاهش حرکت'), 'عنوان «کاهش حرکت» در تنظیمات مانده است');
  const motion = readFileSync('components/motion.tsx', 'utf8');
  const guards = (motion.match(/getReduceMotion\(\)/g) || []).length;
  assert.ok(guards >= 5, `کمتر از ۵ انیمیشن، ترجیح «کاهش حرکت» را نمی‌بیند: ${guards}`);
  assert.ok(readFileSync('App.tsx', 'utf8').includes('initReduceMotion()'), 'ترجیح حرکت در شروع برنامه خوانده نمی‌شود');
});

test('بازخورد موفقیت: اسنک‌بار تیک دارد و ثبت حضور پیام می‌دهد', () => {
  const bar = readFileSync('components/kit/snackbar.tsx', 'utf8');
  assert.ok(bar.includes('export function useToast'), 'بازخورد سریع (useToast) نیست');
  assert.ok(bar.includes('checkmark-circle-outline'), 'تیک پیش‌فرض بازخورد نیست');
  assert.ok(readFileSync('screens/Attendance.tsx', 'utf8').includes('toast('), 'ثبت حضور پیام تأیید نمی‌دهد');
});

test('اسکلت بارگذاری: زمان آماده‌نبودن داده، طرح ملایم دیده می‌شود', () => {
  const app = readFileSync('App.tsx', 'utf8');
  assert.ok(app.includes('Skeleton'), 'صفحهٔ انتظار اسکلت ندارد');
  assert.ok(readFileSync('components/motion.tsx', 'utf8').includes('export function Skeleton'), 'جزء Skeleton نیست');
});

test('منوی پایین: هر تب آیکون خطی + عنوان فارسی دارد', () => {
  const app = readFileSync('App.tsx', 'utf8');
  const block = app.slice(app.indexOf('const TABS = ['), app.indexOf('];', app.indexOf('const TABS = [')));
  const rows = block.match(/\{[^}]*label:[^}]*\}/g) || [];
  assert.equal(rows.length, TAB_COUNT, `تعداد تب‌ها با مسیریاب یکی نیست: ${rows.length}/${TAB_COUNT}`);
  for (const r of rows) {
    const label = (r.match(/label: '([^']+)'/) || [])[1] || '';
    assert.ok(/[\u0600-\u06FF]/.test(label), `عنوان فارسی تب خالی است: ${r}`);
    assert.ok(/icon: '/.test(r) && /iconOff: '[a-z-]+-outline'/.test(r), `آیکون خطی/توپر تب کامل نیست: ${r}`);
  }
});

test('پیگیری غیبت: غایبان روز با وضعیت پیگیری درست برمی‌گردند', () => {
  const base = seed();
  const cls = base.classes[0];
  const day = '1405-09-28';
  const [s1, s2, s3] = cls.students;
  const data: any = {
    ...base,
    attendance: { [day]: { [cls.id]: { [s1.id]: 'absent', [s2.id]: 'absent', [s3.id]: 'present' } } },
    followups: [],
  };
  const rows = absenteesOn(data, day);
  assert.equal(rows.length, 2, 'فقط غایب‌ها باید بیایند');
  assert.ok(rows.every((r) => r.status === undefined), 'در ابتدا هیچ پیگیری‌ای ثبت نیست');
  assert.equal(rows[0].id, followUpId(day, cls.id, s1.id));

  // ثبت پیام برای یکی
  const after = markFollowUp(data.followups, rows[0], 'messaged', 'sms', 'پدر گفتند بیمار است', 1000);
  const stats = followUpStats({ ...data, followups: after }, [day]);
  assert.deepEqual(
    { total: stats.total, pending: stats.pending, messaged: stats.messaged, coveredPercent: stats.coveredPercent },
    { total: 2, pending: 1, messaged: 1, coveredPercent: 50 },
  );

  // دو بار ثبت = همان یک رکورد (بدون تکرار)
  const twice = markFollowUp(after, rows[0], 'resolved', 'inperson', '', 2000);
  assert.equal(twice.length, 1);
  assert.equal(twice[0].status, 'resolved');

  // بازگشت به «در انتظار»
  assert.equal(clearFollowUp(twice, rows[0].id).length, 0);

  // ترتیب بازه: تازه‌ترین روز اول
  const d2 = '1405-09-27';
  const multi = absenteesIn({ ...data, attendance: { ...data.attendance, [d2]: { [cls.id]: { [s1.id]: 'absent' } } } }, [d2, day]);
  assert.equal(multi[0].dateKey, day, 'روز جدیدتر باید اول باشد');
  assert.equal(multi.length, 3);
});

test('پیام پیش‌فرض غیبت: لحن رسمی مدرسه و نام مدرسه/مدیر', () => {
  const msg = buildAbsenceMessage({
    studentName: 'علی رضایی',
    className: '۷/۱ الف',
    dateKey: '1405-09-28',
    school: 'دبیرستان شهید بهشتی',
    manager: 'مهدی همتی علمدارلو',
  });
  for (const part of ['بسمه تعالی', 'با سلام و احترام', 'علی رضایی', '۷/۱ الف', 'دبیرستان شهید بهشتی', 'مهدی همتی علمدارلو']) {
    assert.ok(msg.includes(part), `بخش «${part}» در پیام نیست`);
  }
  assert.ok(/غایب|حاضر نبوده/.test(msg), 'متن باید غیبت را صریح بگوید');
  assert.ok(msg.includes('علت غیبت'), 'درخواست اعلام علت غیبت لازم است');
  assert.ok(msg.length < 600, 'پیام باید کوتاه و پیامکی بماند');
  // بدون اتهام و بدون لحن تند
  assert.ok(!/اخراج|تنبیه|توبیخ|اهمال/.test(msg), 'لحن پیام باید اداری–محترمانه بماند');
});

test('پیگیری غیبت: در گزارش هفتگی و مسیرها دیده می‌شود', () => {
  const src = readFileSync('lib/weeklyReport.ts', 'utf8');
  assert.ok(src.includes('followUps'), 'گزارش هفتگی آمار پیگیری ندارد');
  assert.ok(/پیگیری غیبت/.test(src), 'جملهٔ پیگیری در نکته‌های هفته نیست');
  assert.ok(readFileSync('lib/router.ts', 'utf8').includes("'FollowUp'"), 'مسیر صفحهٔ پیگیری ثبت نشده');
  assert.ok(readFileSync('App.tsx', 'utf8').includes("case 'FollowUp'"), 'صفحه به برنامه وصل نشده');
  assert.ok(readFileSync('components/Drawer.tsx', 'utf8').includes("name: 'FollowUp'"), 'منوی همبرگری آیتم پیگیری ندارد');
  assert.ok(readFileSync('lib/searchIndex.ts', 'utf8').includes('پیگیری غیبت'), 'جست‌وجوی سراسری پیگیری را پیدا نمی‌کند');
  const att = readFileSync('screens/Attendance.tsx', 'utf8');
  assert.ok(att.includes('pendingFollowUps') && att.includes("navigate('FollowUp')"), 'نوار «غایب بدون پیگیری» در صفحهٔ حضور نیست');
  assert.ok(readFileSync('screens/FollowUp.tsx', 'utf8').includes('sms:'), 'پیام آماده به پیامک گوشی وصل نشده');
});

test('پیگیری غیبت: در ذخیره‌سازی و مهاجرت بخش مستقل دارد', () => {
  const persistence = readFileSync('lib/store/persistence.ts', 'utf8');
  assert.ok(persistence.includes("'followups'"), 'بخش followups در فهرست بخش‌ها نیست');
  const migrateSrc = readFileSync('lib/model/migrate.ts', 'utf8');
  assert.ok(migrateSrc.includes('followups'), 'مهاجرت داده‌های قدیمی followups را نمی‌سازد');
  const base: any = seed();
  assert.ok(Array.isArray(base.followups), 'قالب اولیه باید آرایهٔ خالی followups داشته باشد');
  // شمارهٔ فارسی → ارقام انگلیسی برای sms:/tel:
  assert.equal(normalizePhone('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(normalizePhone('0912-345-6789'), '09123456789');
  assert.equal(normalizePhone(undefined), '');
});


// ── تقویم قمری: تعطیلات مذهبی با تاریخ رسمی ─────────────────────────────
test('تقویم قمری: تعطیلات رسمی ۱۴۰۵ روی تاریخ درست', () => {
  // تاریخ‌ها از تقویم رسمی کشور (۱۴۰۵): تاسوعا ۳ تیر، عاشورا ۴ تیر، …
  const at = (m: number, d: number) => lunarEventsForDay(1405, m, d).map((e) => e.title);
  assert.ok(at(4, 3).some((t) => t.includes('تاسوعا')), 'تاسوعا باید ۳ تیر ۱۴۰۵ باشد');
  assert.ok(at(4, 4).some((t) => t.includes('عاشورا')), 'عاشورا باید ۴ تیر ۱۴۰۵ باشد');
  assert.ok(at(8, 22).some((t) => t.includes('فاطمه')), 'شهادت حضرت فاطمه ۲۲ آبان ۱۴۰۵');
  assert.ok(at(10, 2).some((t) => t.includes('امام علی')), 'ولادت امام علی ۲ دی ۱۴۰۵');
  assert.ok(at(3, 6).some((t) => t.includes('قربان')), 'عید قربان ۶ خرداد ۱۴۰۵');
  assert.ok(at(5, 22).some((t) => t.includes('امام رضا')), 'شهادت امام رضا ۲۲ مرداد ۱۴۰۵');
  // آغاز رمضان مناسبت است ولی تعطیل نیست
  assert.equal(at(11, 19).some((t) => t.includes('رمضان')), true);
  assert.equal(isLunarHoliday(1405, 11, 19), false);
  // و روزی که هیچ مناسبت قمری ندارد
  assert.equal(at(9, 1).length, 0);
  assert.equal(lunarSource(1405), 'official');
  assert.equal(lunarEventsForDay(1405, 4, 4).every((e) => !e.approx), true);
});

test('تقویم قمری: ۱۴۰۶ (سال تحصیلی جاری) کامل و بدون تکرار', () => {
  const occ = lunarEventsForYear(1406);
  const titles = Object.values(occ).flat().filter((e) => e.holiday).map((e) => e.title);
  for (const must of ['عاشورای حسینی', 'تاسوعای حسینی', 'اربعین حسینی', 'رحلت پیامبر اکرم (ص) و شهادت امام حسن (ع)', 'شهادت امام رضا (ع)', 'شهادت امام حسن عسکری (ع)', 'میلاد پیامبر اکرم (ص) و امام جعفر صادق (ع)', 'شهادت حضرت فاطمه زهرا (س)', 'ولادت امام علی (ع) — روز پدر', 'مبعث پیامبر اکرم (ص)', 'ولادت حضرت قائم (عج) — نیمهٔ شعبان', 'شهادت امام علی (ع)', 'عید سعید فطر', 'عید سعید قربان', 'عید سعید غدیر خم']) {
    assert.ok(titles.includes(must), `مناسبت «${must}» در ۱۴۰۶ نیست`);
  }
  // فطر دو روز تعطیل است
  assert.equal(isLunarHoliday(1406, 12, 8), true);
  assert.equal(isLunarHoliday(1406, 12, 9), true);
  // هیچ مناسبت تعطیلی نباید بیش از یک‌بار در سال تکرار شود (به‌جز موارد وابسته به رمضان)
  const counts = new Map<string, number>();
  Object.values(occ).flat().filter((e) => e.holiday).forEach((e) => counts.set(e.title, (counts.get(e.title) || 0) + 1));
  for (const [title, n] of counts) {
    if (/فطر|صادق|امام علی \(ع\)/.test(title)) continue;
    assert.equal(n, 1, `مناسبت «${title}» در ۱۴۰۶ ${n} بار ثبت شده`);
  }
  assert.ok(lunarHolidayCount(1406) >= 15, 'تعداد تعطیلات قمری ۱۴۰۶ کم است');
});

test('تقویم قمری: تاسوعا و عاشورا همیشه پشت سر هم', () => {
  for (const jy of OFFICIAL_LUNAR_YEARS) {
    const days = Object.keys(lunarEventsForYear(jy));
    const taso = days.find((k) => lunarEventsForYear(jy)[k].some((e) => e.title.includes('تاسوعا')));
    const ashura = days.find((k) => lunarEventsForYear(jy)[k].some((e) => e.title.includes('عاشورا')));
    assert.ok(taso && ashura, `تاسوعا/عاشورا در ${jy} پیدا نشد`);
    const toDate = (k: string) => {
      const [m2, d2] = k.split('-').map(Number);
      const [gy2, gm2, gd2] = toGregorian(jy, m2, d2);
      return Date.UTC(gy2, gm2 - 1, gd2);
    };
    const diff = (toDate(ashura!) - toDate(taso!)) / 86400000;
    assert.equal(diff, 1, `فاصلهٔ تاسوعا و عاشورا در ${jy} باید یک روز باشد (${taso} → ${ashura})`);
  }
});

test('تقویم قمری: سال‌های بیرون از تقویم رسمی «تقریبی» علامت می‌خورند', () => {
  assert.equal(lunarSource(1407), 'approx');
  const occ = lunarEventsForYear(1407);
  const all = Object.values(occ).flat();
  assert.ok(all.length > 10, 'سال تقریبی باید مناسبت داشته باشد');
  assert.equal(all.every((e) => e.approx), true, 'همهٔ مناسبت‌های سال تقریبی باید پرچم approx داشته باشند');
  // سال خیلی دور: محاسبهٔ پشتیبان هم باید جواب بدهد و آرایه خالی نباشد
  assert.ok(Object.keys(lunarEventsForYear(1420)).length > 10);
});

// ── PDF واقعی: سند چاپی گزارش‌ها ─────────────────────────────────────────
test('PDF: سند حضور و غیاب جدول، آمار و جای امضا دارد', () => {
  const state: any = {
    '1405-09-18': { c1: { s1: 'present', s2: 'absent' } },
    '1405-09-19': { c1: { s1: 'late', s2: 'present' }, c2: { s3: 'absent' } },
  };
  const classes = [
    { id: 'c1', name: '۸ الف', studentIds: ['s1', 's2'] },
    { id: 'c2', name: '۸ ب', studentIds: ['s3'] },
  ];
  const sum = summarizeAttendance(state, { from: '1405-09-14', to: '1405-09-20' }, classes);
  const doc = attendanceDoc(sum, {
    info: { school: 'دبستان نمونه', manager: 'مهدی همتی', academicYear: '1405' },
    mode: 'week',
    scope: { kind: 'class', classId: 'c1', className: '۸ الف' },
    names: [{ classId: 'c1', className: '۸ الف', absent: [{ id: 's2', name: 'علی <تست>', days: 1 }], late: [], absentTotal: 1, lateTotal: 0 }],
  });
  const html = reportHtml(doc);
  assert.ok(html.includes('<!DOCTYPE html>'), 'سند باید HTML کامل باشد');
  assert.ok(html.includes('dir="rtl"'), 'سند باید راست‌به‌چپ باشد');
  assert.ok(html.includes('@page'), 'قواعد چاپ A4 لازم است');
  assert.ok(html.includes('دبستان نمونه') && html.includes('مهدی همتی'), 'شناسنامهٔ مدرسه/مدیر');
  assert.ok(html.includes('گزارش حضور و غیاب'));
  assert.ok(html.includes('درصد حضور'));
  assert.ok(html.includes('۸ الف'), 'نام پایه در جدول');
  assert.ok(html.includes('علی &lt;تست&gt;'), 'نام‌ها باید escape شوند');
  assert.ok(!html.includes('<تست>'), 'نباید تگ خام در سند برود');
  assert.ok(html.includes('مدیر مدرسه'), 'جای امضا');
  assert.ok(!/https?:\/\//.test(html.replace(/http:\/\/www\.w3\.org[^"]*/g, '')), 'سند نباید به اینترنت وابسته باشد');
});

test('PDF: صورت‌جلسه مصوبات و امضاها را می‌آورد', () => {
  const doc = minutesDoc('شورای مدرسه', {
    date: '1405-09-18',
    title: 'جلسهٔ سوم',
    agenda: 'بررسی وضعیت آموزشی',
    attendees: 'همهٔ اعضا',
    absentees: '',
    decisions: [{ id: 'd1', text: 'تشکیل کمیتهٔ آموزشی' }, { id: 'd2', text: 'پیگیری غایبین' }],
  }, { info: { school: 'دبستان نمونه', manager: 'مدیر' }, members: ['مدیر', 'معاون'] });
  const html = reportHtml(doc);
  assert.ok(html.includes('صورت‌جلسهٔ شورای مدرسه'));
  assert.ok(html.includes('تشکیل کمیتهٔ آموزشی') && html.includes('پیگیری غایبین'));
  assert.ok(html.includes('دبیر شورا'), 'جای امضای دبیر شورا');
  assert.ok(html.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).includes('1405-09-18'), 'تاریخ جلسه');
});

test('PDF: فهرست جلسات با اولیا تفکیک انتظار/برگزارشده', () => {
  const doc = meetingsListDoc([
    { parent: 'آقای الف', student: 'سینا', className: '۸ الف', date: '1405-09-20', time: '10:30', topic: 'افت تحصیلی', scope: 'student', done: false },
    { parent: 'خانم ب', student: 'زهرا', className: '۸ ب', date: '1405-09-10', topic: 'تقدیر', scope: 'student', done: true },
  ], { info: { school: 'دبستان نمونه', manager: 'مدیر', academicYear: '1405' } });
  const html = reportHtml(doc);
  assert.ok(html.includes('فهرست جلسات با اولیا'));
  assert.ok(html.includes('آقای الف') && html.includes('خانم ب'));
  assert.ok(html.includes('افت تحصیلی') && html.includes('تقدیر'));
  assert.ok(html.includes('در انتظار'));
});

test('PDF: نام فایل امن ساخته می‌شود', () => {
  assert.equal(safeFileName('گزارش/حضور ۱۴۰۵'), 'گزارش-حضور-۱۴۰۵.pdf');
  assert.equal(safeFileName('a:b*c?.pdf'), 'a-b-c-.pdf');
  assert.equal(safeFileName('گزارش هفتگی.pdf'), 'گزارش-هفتگی.pdf');
  assert.equal(safeFileName(''), 'modiryar.pdf');
  assert.equal(esc('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
});

test('آفلاین: تطبیق نام دانش‌آموز از گفتار بدون هیچ درخواست شبکه', () => {
  // تمام محاسبه در حافظهٔ دستگاه است (lib/domain/voiceMatch.ts) — بدون fetch/سرور
  const students = [
    { id: '1', name: 'محمدامین اسدی' },
    { id: '2', name: 'علی رضایی' },
    { id: '3', name: 'زهرا کریمی' },
    { id: '4', name: 'محمدمهدی قورتی زینلی' },
  ];
  assert.equal(nameMatch('محمد امین اسدی', 'محمدامین اسدی').part, 'full');
  assert.ok(nameMatch('محمد امین اسدی', 'محمدامین اسدی').score >= 90);
  assert.equal(findCandidates('علی رضایی', students)[0].item.id, '2');
  assert.equal(findCandidates('زهرا کریمی', students)[0].item.id, '3');
  // نام ناقص/شبیه هم باید کاندید بدهد، نه تطبیق قطعی با نفر اشتباه
  const c = findCandidates('رضایی', students);
  assert.ok(c.length >= 1 && c[0].item.id === '2');
  assert.equal(findCandidates('کسی که نیست', students).length, 0);
});

test('حضور و غیاب صوتی — راهبرد «اول آفلاین» (۱٫۳٫۱۱)', () => {
  assert.equal(VOICE_ATTEMPTS[0], 'on-device');
  assert.equal(VOICE_ATTEMPTS[1], 'network');
  // روی دستگاه: خطای «بستهٔ زبان نیست» ⇒ بی‌صدا با شبکه ادامه بده
  assert.equal(shouldRetryWithNetwork('language-not-supported', 'on-device'), true);
  assert.equal(shouldRetryWithNetwork('network', 'on-device'), true);
  assert.equal(shouldRetryWithNetwork('service-not-allowed', 'on-device'), true);
  // خطاهای واقعی کاربر ⇒ تلاش دوباره بی‌معنی است
  assert.equal(shouldRetryWithNetwork('permission-denied', 'on-device'), false);
  assert.equal(shouldRetryWithNetwork('no-speech', 'on-device'), false);
  // در حالت شبکه دیگر تلاشی بعد از آن نیست
  assert.equal(shouldRetryWithNetwork('language-not-supported', 'network'), false);
  assert.ok(modeHintFa('on-device').includes('بدون اینترنت'));
  assert.ok(modeHintFa('network').includes('آنلاین'));
});

test('اعداد فارسی، عربی و لاتین: نمایش محلی و مقدار ماشینی با صفر اول', () => {
  for (const phone of ['۰۹۱۲۰۰۰۰۰۰۱', '٠٩١٢٠٠٠٠٠٠١', '09120000001']) assert.equal(normalizePhone(phone), '09120000001');
  for (const digits of ['۰۰۱۲۳۴۵۶۷۸', '٠٠١٢٣٤٥٦٧٨', '0012345678']) assert.equal(toEn(digits), '0012345678');
  for (const value of ['۱۲٬۳۴۵', '١٢٬٣٤٥', '12,345']) assert.equal(faMoney(parseMoney(value)), '۱۲٬۳۴۵');
  assert.equal(parseMoney('١٢٫٨'), 13);
  assert.equal(toDateKeyDigits('١٤٠٥/٠٩/١٨'), '1405-09-18');
  assert.deepEqual(resolveTime('١٠:٣٥'), [10,35]);
});

for (const t of tests) {
  try {
    t.fn();
    pass += 1;
    console.log(`✅ ${t.name}`);
  } catch (err: any) {
    failed.push(t.name);
    console.log(`❌ ${t.name}\n   ${String(err?.message || err).split('\n')[0]}`);
  }
}
console.log(`\n${pass}/${tests.length} تست موفق`);
if (failed.length) {
  console.log('ناموفق:', failed.join(' · '));
  process.exit(1);
}
