/**
 * تست‌های سبک مدیریار — `npm test`
 * بدون وابستگی جدید (tsx + assert داخلی Node) تا در هر ماشینی اجرا شود.
 */
import assert from 'node:assert/strict';
import { toJalali, toGregorian, toEn, jalaliKey, todayKeyJ } from '../lib/persian';
import { alarmDate, upcomingAlarms } from '../lib/alarmMath';
import { filterYear, inYear } from '../lib/yearFilter';

type Test = { name: string; fn: () => void };
const tests: Test[] = [];

const test = (name: string, fn: () => void) => tests.push({ name, fn });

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

/* -------------------------------- اجرا -------------------------------- */
let pass = 0;
const failed: string[] = [];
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
