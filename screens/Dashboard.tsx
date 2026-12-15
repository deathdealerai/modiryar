import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Pressable, RefreshControl, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { T, Card, Row, useTheme, useLayout, SectionHeader } from '../components/ui';
import { Hero } from '../components/Hero';
import { TodayProgress } from '../components/TodayProgress';
import { Stagger, PressableScale } from '../components/motion';
import { IconGlyph } from '../components/IconGlyph';
import { useStore } from '../lib/store';
import { useTourTarget } from '../components/tour/registry';
import { useNav } from '../lib/nav';
import { todayJalali, formatJalali, jWeekDays, jalaliWeekDay, toGregorian, toFa, jalaliKey, toEn, shiftKey, weekDayNameOfKey, shortDateLabel } from '../lib/persian';
import { birthdaysOn, BirthdayPerson, ageLabel } from '../lib/birthday';
import { examsOnDate } from '../lib/domain/exams';
import { schoolDaySummary } from '../lib/domain/attendance';
import { OCCASIONS } from './Calendar';
import { StreakCard } from '../components/StreakCard';
import { TodayDesk, DeskStep } from '../components/TodayDesk';
import { SetupCard } from '../components/SetupCard';
import { buildSetup } from '../lib/setup';
import { computeStreak, AttendanceMap } from '../lib/habit';
import {
  DEFAULT_REMINDER, REMINDER_NUDGE_KEY, ReminderConfig, displayTime,
  isPastReminder, loadReminder, untilReminder,
} from '../lib/reminder';
import { loadJSON, saveJSONStrict } from '../lib/storage';
import { cancel, scheduleAt, testNotification } from '../lib/notify';

const MGMT_QUOTES = [
  'مدیریت یعنی انجام درست کارها؛ رهبری یعنی انجام کارهای درست. — پیتر دراکر',
  'بهترین راه پیش‌بینی آینده، ساختن آن است. — پیتر دراکر',
  'فرهنگ، استراتژی را برای صبحانه می‌خورد. — پیتر دراکر',
  'آنچه اندازه‌گیری شود، انجام می‌شود. — پیتر دراکر',
  'رهبری، هنر به‌دست‌آوردن نتایج خارق‌العاده از افراد معمولی است. — جان مکسول',
  'یک رهبر کسی است که راه را می‌داند، راه را می‌رود و راه را نشان می‌دهد. — جان مکسول',
  'مردم به میزان توجه تو اهمیت می‌دهند، نه به میزان دانش تو. — جان مکسول',
  'کیفیت هرگز تصادفی نیست؛ همیشه نتیجهٔ تلاش هوشمندانه است. — جان راسکین',
  'با هم بودن یک آغاز است، با هم ماندن پیشرفت، و با هم کار کردن موفقیت. — هنری فورد',
  'اگر همه با هم پیش بروند، موفقیت خودش می‌آید. — هنری فورد',
  'تنها کاری که رؤیا را ناممکن می‌کند، ترس از شکست است. — پائولو کوئلیو',
  'رهبران بزرگ، اعتمادبه‌نفس ایجاد می‌کنند و ترس را از میان برمی‌دارند. — سایمون سینک',
  'با «چرا» شروع کن؛ مردم به دلیل کار تو ایمان می‌آورند، نه به خودِ کار. — سایمون سینک',
  'موفقیت نهایی نیست و شکست کشنده نیست؛ آنچه مهم است شجاعتِ ادامه‌دادن است. — وینستون چرچیل',
  'برای بهبود، باید تغییر کرد؛ و برای کامل‌شدن، باید مکرر تغییر کرد. — وینستون چرچیل',
  'نظم و انضباط، پل میان اهداف و دستاوردهاست. — جیم ران',
  'رهبری، ظرفیت تبدیل چشم‌انداز به واقعیت است. — وارن بنیس',
  'کارکنان را چنان پرورش ده که بتوانند بروند؛ و چنان رفتار کن که بخواهند بمانند. — ریچارد برانسون',
];

export function Dashboard({ navigate, goTab, onSearch, onHelp }: { navigate: (s: string, p?: any) => void; goTab: (i: number) => void; onSearch?: () => void; onHelp?: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, ready } = useStore();
  const menuTarget = useTourTarget('menu');
  const searchTarget = useTourTarget('search');
  const statsTarget = useTourTarget('stats');
  const todayTarget = useTourTarget('today-cards');
  const helpTarget = useTourTarget('help');
  const nav = useNav();
  const { isTablet, contentWidth } = useLayout();
  const [refreshing, setRefreshing] = React.useState(false);
  const [jy, jm, jd] = todayJalali();
  const wd = (() => { const [gy, gmo, gdd] = toGregorian(jy, jm, jd); return jWeekDays[jalaliWeekDay(gy, gmo, gdd)]; })();
  const todayKey = jalaliKey(jy, jm, jd);
  const dateLabel = formatJalali(jy, jm, jd);
  const todayOccasion = OCCASIONS[`${String(jm).padStart(2, '0')}-${String(jd).padStart(2, '0')}`];
  const mgmtQuote = useMemo(() => MGMT_QUOTES[Math.floor(Math.random() * MGMT_QUOTES.length)], []);

  // — عادت روزانه: زنجیرهٔ ثبت حضور —
  const streak = useMemo(() => computeStreak(data.attendance as AttendanceMap, todayKey), [data.attendance, todayKey]);
  const streakTarget = useTourTarget('streak');
  const deskTarget = useTourTarget('desk');
  const weeklyTarget = useTourTarget('weekly');

  // — درصد راه‌اندازی مدرسه —
  const setup = useMemo(() => buildSetup(data), [data]);

  // — میز کار امروز: سه قدم —
  const deskSteps: DeskStep[] = useMemo(() => {
    const plans = (data.plans || []) as any[];
    const planTodayDone = plans.some((p) => p.status === 'done' && (p.dueDate === todayKey || p.startDate === todayKey));
    const planExists = plans.some((p) => p.dueDate === todayKey || p.startDate === todayKey);
    const checklistToday = data.checklistDays?.[todayKey] || {};
    const checklistDone = Object.values(checklistToday).some((rec) => rec && Object.values(rec).some((v) => v === 'done'));
    const firstChecklist = data.checklists[0];
    return [
      {
        id: 'att',
        title: 'حضور امروز را ثبت کن',
        hint: streak.todayDone ? 'ثبت شد' : '۳۰ ثانیه — مبنای گزارش ماهانه',
        done: streak.todayDone,
        icon: 'checkmark-done-outline',
        onPress: () => goTab(1),
      },
      {
        id: 'plan',
        title: planExists ? 'کار امروز برنامه‌ریزی' : 'یک کار برای امروز بنویس',
        hint: planTodayDone ? 'انجام شد' : 'کارهای امروز را از پلنر ببین',
        done: planTodayDone,
        icon: 'checkbox-outline',
        onPress: () => goTab(2),
      },
      {
        id: 'check',
        title: 'یک آیتم چک‌لیست امروز',
        hint: checklistDone ? 'انجام شد' : 'بهداشت، نیروی انسانی، اجرایی، خرید',
        done: checklistDone,
        icon: 'list-outline',
        onPress: () => (firstChecklist ? navigate('Checklist', { id: firstChecklist.id }) : goTab(0)),
      },
    ];
  }, [data, streak.todayDone, todayKey, goTab, navigate]);

  // — یادآور روزانه —
  const [reminder, setReminder] = useState<ReminderConfig>(DEFAULT_REMINDER);
  const [clock, setClock] = useState(() => new Date());
  const [nudgeClosed, setNudgeClosed] = useState(false);
  useEffect(() => { let alive = true; void loadReminder().then((cfg) => { if (alive) setReminder(cfg); }); return () => { alive = false; }; }, []);
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const reminderDue = reminder.enabled && !streak.todayDone && isPastReminder(clock, reminder.time);

  // نوتیفیکیشن یادآور، روزی یک بار
  useEffect(() => {
    if (!reminderDue || !ready) return undefined;
    let alive = true;
    void (async () => {
      const seen = await loadJSON<{ day?: string }>(REMINDER_NUDGE_KEY, {});
      if (!alive || seen?.day === todayKey) return;
      await saveJSONStrict(REMINDER_NUDGE_KEY, { day: todayKey, at: Date.now() });
      testNotification('حضور امروز ثبت نشده', `یادآور ساعت ${displayTime(reminder.time)} — زنجیرهٔ ${toFa(streak.current)} روزه در خطر است.`);
    })();
    return () => { alive = false; };
  }, [reminderDue, ready, todayKey, reminder.time, streak.current]);

  // اگر برنامه باز بماند، سر ساعت یادآوری نوتیفیکیشن بده
  useEffect(() => {
    if (!reminder.enabled) return undefined;
    const at = untilReminder(new Date(), reminder.time);
    if (!at) return undefined;
    scheduleAt('daily-reminder', at, 'مدیریار', 'حضور امروز را ثبت کن');
    return () => cancel('daily-reminder');
  }, [reminder.enabled, reminder.time]);

  const stats = useMemo(() => {
    const totalStudents = data.classes.reduce((a, c) => a + c.students.length, 0);
    const todayAtt = data.attendance[todayKey] || {};
    let present = 0, absent = 0, late = 0;
    Object.values(todayAtt).forEach((cls) => Object.values(cls).forEach((s) => { if (s === 'present') present++; if (s === 'absent') absent++; if (s === 'late') late++; }));
    return { totalStudents, present, absent, late, classes: data.classes.length, teachers: data.teachers.length };
  }, [data, todayKey]);

  // آمار حضور کل مدرسه برای نوار «ثبت حضور امروز»
  const attendanceToday = useMemo(() => {
    const sizes: Record<string, number> = {};
    data.classes.forEach((c) => { sizes[c.id] = c.students.length; });
    return schoolDaySummary(data.attendance, sizes, todayKey);
  }, [data.attendance, data.classes, todayKey]);

  const todayEvents = useMemo(() => data.events.filter((e) => e.dateKey === todayKey), [data.events, todayKey]);

  const tomorrowKey = useMemo(() => shiftKey(todayKey, 1), [todayKey]);
  const tomorrowEvents = useMemo(() => data.events.filter((e) => e.dateKey === tomorrowKey), [data.events, tomorrowKey]);

  /** امتحان‌های یک روز (تاریخ امتحان به‌صورت شمسی ذخیره می‌شود) */
  const examsOn = (key: string) => examsOnDate(data.exams, key);

  const todayExams = useMemo(() => examsOn(todayKey), [data.exams, todayKey]);
  const tomorrowExams = useMemo(() => examsOn(tomorrowKey), [data.exams, tomorrowKey]);

  const todayBirthdays = useMemo(() => birthdaysOn(data, todayKey), [data, todayKey]);
  const tomorrowBirthdays = useMemo(() => birthdaysOn(data, tomorrowKey), [data, tomorrowKey]);

  // پاپ‌آپ و یادآوری تولد دانش‌آموزان حذف شده است (درخواست کاربر).


  const onRefresh = () => { setRefreshing(true); setTimeout(() => setRefreshing(false), 700); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      {/* top bar — light, with easy-to-reach hamburger */}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 6, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable ref={menuTarget} onPress={() => nav?.openMenu?.()} hitSlop={20} accessibilityLabel="باز کردن منو" style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 15, backgroundColor: pressed ? theme.primary : theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 2 })}>
          <Ionicons name="menu" size={26} color={theme.primary} />
        </Pressable>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
          <Pressable
            ref={searchTarget}
            onPress={onSearch}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="جست‌وجوی سراسری"
            style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="search-outline" size={22} color={theme.primary} />
          </Pressable>
          <PressableScale
            innerRef={helpTarget}
            onPress={() => onHelp?.()}
            accessibilityLabel="راهنما و آموزش بخش‌ها"
            style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.primary + '1A', borderWidth: 1, borderColor: theme.primary + '40', alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="help-circle-outline" size={23} color={theme.primary} />
          </PressableScale>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 152, alignSelf: 'center', width: '100%', maxWidth: contentWidth }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}>
        {/* هیرو با گرادیان و تصویرسازی اختصاصی */}
        <Hero
          school={data.profile.school}
          manager={data.profile.manager}
          dateLabel={dateLabel}
          weekday={wd}
          students={stats.totalStudents}
          teachers={stats.teachers}
          classes={stats.classes}
          attendance={attendanceToday}
          onAttend={() => goTab(1)}
        />

        {/* عادت روزانه: زنجیرهٔ ثبت + یادآور */}
        <View ref={streakTarget as any} collapsable={false}>
          <StreakCard info={streak} onAttend={() => goTab(1)} />
        </View>
        {/* میز کار امروز */}
        <View ref={deskTarget as any} collapsable={false}>
          <TodayDesk steps={deskSteps} />
        </View>

        {/* درصد راه‌اندازی مدرسه */}
        <SetupCard
          progress={setup}
          onGo={(step) => {
            if (step.target.screen) navigate(step.target.screen, step.target.params);
            else if (step.target.tab != null) goTab(step.target.tab);
          }}
        />

        {reminderDue && !nudgeClosed && (
          <Card style={{ marginTop: 12, padding: 12, borderRadius: 18, backgroundColor: theme.warning + '14', borderColor: theme.warning + '55' }}>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              <Ionicons name="alarm-outline" size={19} color={theme.warning} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <T size={12.5} weight="800" color={theme.text}>یادآور روزانه — ساعت {displayTime(reminder.time)}</T>
                <T size={11.5} color={theme.subtext} style={{ marginTop: 3, lineHeight: 19 }}>
                  حضور امروز ثبت نشده؛ همین حالا ۳۰ ثانیه وقت بگذار تا گزارش ماهانه‌ات کامل بماند.
                </T>
                <Pressable
                  onPress={() => goTab(1)}
                  accessibilityRole="button"
                  accessibilityLabel="رفتن به ثبت حضور"
                  style={({ pressed }) => ({ marginTop: 8, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, backgroundColor: pressed ? theme.warning + 'DD' : theme.warning })}
                >
                  <T size={11.5} weight="800" color="#fff">ثبت حضور امروز</T>
                </Pressable>
              </View>
              <Pressable onPress={() => setNudgeClosed(true)} accessibilityLabel="بستن یادآور" hitSlop={10}>
                <Ionicons name="close" size={16} color={theme.muted} />
              </Pressable>
            </Row>
          </Card>
        )}

        {/* گزارش هفتگی — یک ضربه تا ارسال */}
        <Pressable
          ref={weeklyTarget as any}
          onPress={() => navigate('WeeklyReport')}
          accessibilityRole="button"
          accessibilityLabel="گزارش هفتگی مدرسه"
          style={({ pressed }) => ({ marginTop: 12, opacity: pressed ? 0.9 : 1 })}
        >
          <Card style={{ padding: 12, borderRadius: 18, backgroundColor: theme.primarySoft, borderColor: theme.primary + '33' }}>
            <Row gap={10} style={{ alignItems: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primary + '22', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="document-text-outline" size={20} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={12.5} weight="800">گزارش هفتگی مدرسه</T>
                <T size={10.5} color={theme.subtext} style={{ marginTop: 2 }}>
                  خلاصهٔ هفته آماده است — متن، PDF با سربرگ یا تصویر برای گروه
                </T>
              </View>
              <Ionicons name="chevron-back" size={18} color={theme.primary} />
            </Row>
          </Card>
        </Pressable>

        {/* حلقهٔ پیشرفت کارهای امروز */}
        <View ref={todayTarget} collapsable={false}>
          <TodayProgress checklists={data.checklists} days={data.checklistDays} dateKey={todayKey} onOpen={(id) => navigate('Checklist', { id })} />
        </View>

        {/* جملهٔ روز */}
        <Stagger index={1} style={{ marginTop: 14 }}>
          <Card style={{ borderRadius: 20, padding: 14 }}>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <IconGlyph name="megaphone" size={24} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={12.5} color={theme.subtext} style={{ lineHeight: 22 }}>{mgmtQuote}</T>
                {todayOccasion ? (
                  <Row gap={5} style={{ alignItems: 'center', marginTop: 8 }}>
                    <Ionicons name="calendar-number-outline" size={15} color={theme.primary} />
                    <T size={11.5} weight="700" color={theme.primary}>امروز، روز {todayOccasion}</T>
                  </Row>
                ) : null}
              </View>
            </Row>
          </Card>
        </Stagger>

        {/* today's checklist */}
        <SectionHeader icon="checkbox-outline" title="چک لیست امروز" subtitle="بررسی روزانهٔ وضعیت مدرسه" />
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 14 }}>
          {data.checklists.map((c) => {
            const rec = data.checklistDays?.[todayKey]?.[c.id] || {};
            const d = c.items.filter((i) => rec[i.id] === 'done').length;
            return (
              <PressableScale key={c.id} onPress={() => navigate('Checklist', { id: c.id })} style={{ width: isTablet ? '23.5%' : '47%', flexGrow: 1 }}>
                <Card style={{ padding: 16, borderRadius: 22 }}>
                  <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                    <IconGlyph name={c.icon} size={28} color={theme.primary} />
                  </View>
                  <T size={15} weight="700">{c.name}</T>
                  <Row gap={6} style={{ marginTop: 10 }}>
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: theme.success }} />
                    <T size={12} color={theme.muted}>{toFa(d)} از {toFa(c.items.length)} انجام‌شده</T>
                  </Row>
                </Card>
              </PressableScale>
            );
          })}
        </View>

        {/* برنامه‌های امروز: تقویم + امتحان + تولد */}
        <SectionHeader
          icon="sunny-outline"
          title="برنامه‌های امروز"
          subtitle={`${wd} ${dateLabel} — رویداد، آلارم، امتحان و تولد`}
          actionLabel="تقویم"
          onAction={() => goTab(4)}
        />
        <DayProgram
          theme={theme}
          events={todayEvents}
          exams={todayExams}
          birthdays={todayBirthdays}
          empty="برای امروز برنامه‌ای در تقویم، امتحانی یا تولدی ثبت نشده است."
          onCalendar={() => goTab(4)}
          onExams={() => navigate('Exams')}
        />

        {/* برنامه‌های فردا */}
        <SectionHeader
          icon="calendar-outline"
          title="برنامه‌های فردا"
          subtitle={`${weekDayNameOfKey(tomorrowKey)} ${shortDateLabel(tomorrowKey)} — نگاهی به روز بعد`}
          actionLabel="تقویم"
          onAction={() => goTab(4)}
        />
        <DayProgram
          theme={theme}
          events={tomorrowEvents}
          exams={tomorrowExams}
          birthdays={tomorrowBirthdays}
          empty="برای فردا برنامه‌ای ثبت نشده است."
          onCalendar={() => goTab(4)}
          onExams={() => navigate('Exams')}
        />

      </ScrollView>
    </View>
  );
}

/** فهرست برنامه‌های یک روز: آلارم‌ها، رویدادها، امتحان‌ها و تولدها */
function DayProgram({
  theme, events, exams, birthdays, empty, onCalendar, onExams,
}: {
  theme: any;
  events: any[];
  exams: any[];
  birthdays: BirthdayPerson[];
  empty: string;
  onCalendar: () => void;
  onExams: () => void;
}) {
  const rows: { key: string; icon: any; color: string; title: string; sub: string; onPress?: () => void }[] = [];

  birthdays.forEach((b) =>
    rows.push({
      key: `b-${b.kind}-${b.id}`,
      icon: 'gift',
      color: '#E0A106',
      title: `تولد ${b.name}`,
      sub: `${b.kind === 'student' ? 'دانش‌آموز' : 'پرسنل'}${b.extra ? ` • ${b.extra}` : ''}${b.age ? ` • ${ageLabel(b.age)}` : ''}`,
    }),
  );

  [...events]
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))
    .forEach((e) => {
      const meta = e.type === 'holiday' ? { icon: 'flag', color: theme.danger, label: 'تعطیلی' }
        : e.type === 'alarm' ? { icon: 'alarm', color: theme.warning, label: 'آلارم' }
          : { icon: 'bookmark', color: theme.primary, label: 'رویداد' };
      rows.push({
        key: `e-${e.id}`,
        icon: meta.icon,
        color: meta.color,
        title: e.title,
        sub: `${meta.label}${e.time ? ` • ساعت ${toFa(e.time)}` : ''}`,
        onPress: onCalendar,
      });
    });

  exams.forEach((x) =>
    rows.push({
      key: `x-${x.id}`,
      icon: 'document-text',
      color: theme.accent,
      title: `امتحان ${x.subject}`,
      sub: `${x.className || 'کلاس'} • ${x.type}${x.time ? ` • ساعت ${toFa(x.time)}` : ''}`,
      onPress: onExams,
    }),
  );

  if (rows.length === 0) {
    return (
      <Card style={{ borderRadius: 22 }}>
        <Row gap={10}><Ionicons name="calendar-clear-outline" size={20} color={theme.muted} /><T color={theme.muted} style={{ flex: 1 }}>{empty}</T></Row>
      </Card>
    );
  }

  return (
    <Card style={{ padding: 0, borderRadius: 22 }}>
      {rows.map((r, i) => (
        <Pressable key={r.key} onPress={r.onPress} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 13, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
          <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: r.color + '18', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={r.icon} size={21} color={r.color} />
          </View>
          <View style={{ flex: 1 }}>
            <T weight="700" numberOfLines={1}>{r.title}</T>
            <T size={12} color={theme.muted} numberOfLines={1}>{r.sub}</T>
          </View>
          {r.onPress ? <Ionicons name="chevron-back" size={17} color={theme.muted} /> : null}
        </Pressable>
      ))}
    </Card>
  );
}
