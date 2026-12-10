import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Pressable, RefreshControl, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { T, Card, Row, useTheme, useLayout, SectionHeader } from '../components/ui';
import { Hero } from '../components/Hero';
import { TodayProgress } from '../components/TodayProgress';
import { Stagger, PressableScale } from '../components/motion';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import { todayJalali, formatJalali, jWeekDays, jalaliWeekDay, toGregorian, toFa, jalaliKey, toEn, shiftKey, weekDayNameOfKey, shortDateLabel } from '../lib/persian';
import { loadJSON, saveJSON } from '../lib/storage';
import { birthdaysOn, BirthdayPerson, ageLabel, upcomingBirthdays } from '../lib/birthday';
import { BirthdayModal } from '../components/BirthdayModal';import { alarmAlert } from '../lib/notify';
import { OCCASIONS } from './Calendar';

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

export function Dashboard({ navigate, goTab }: { navigate: (s: string, p?: any) => void; goTab: (i: number) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, ready } = useStore();
  const nav = useNav();
  const { isTablet, contentWidth } = useLayout();
  const [refreshing, setRefreshing] = React.useState(false);
  const [jy, jm, jd] = todayJalali();
  const wd = (() => { const [gy, gmo, gdd] = toGregorian(jy, jm, jd); return jWeekDays[jalaliWeekDay(gy, gmo, gdd)]; })();
  const todayKey = jalaliKey(jy, jm, jd);
  const dateLabel = formatJalali(jy, jm, jd);
  const todayOccasion = OCCASIONS[`${String(jm).padStart(2, '0')}-${String(jd).padStart(2, '0')}`];
  const mgmtQuote = useMemo(() => MGMT_QUOTES[Math.floor(Math.random() * MGMT_QUOTES.length)], []);

  const stats = useMemo(() => {
    const totalStudents = data.classes.reduce((a, c) => a + c.students.length, 0);
    const todayAtt = data.attendance[todayKey] || {};
    let present = 0, absent = 0, late = 0;
    Object.values(todayAtt).forEach((cls) => Object.values(cls).forEach((s) => { if (s === 'present') present++; if (s === 'absent') absent++; if (s === 'late') late++; }));
    return { totalStudents, present, absent, late, classes: data.classes.length, teachers: data.teachers.length };
  }, [data, todayKey]);

  const todayEvents = useMemo(() => data.events.filter((e) => e.dateKey === todayKey), [data.events, todayKey]);

  const tomorrowKey = useMemo(() => shiftKey(todayKey, 1), [todayKey]);
  const tomorrowEvents = useMemo(() => data.events.filter((e) => e.dateKey === tomorrowKey), [data.events, tomorrowKey]);

  /** امتحان‌های یک روز (تاریخ امتحان به‌صورت شمسی ذخیره می‌شود) */
  const examsOn = (key: string) =>
    (data.exams || [])
      .filter((e) => toEn(String(e.date || '')).replace(/[^\d-]/g, '') === key)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

  const todayExams = useMemo(() => examsOn(todayKey), [data.exams, todayKey]);
  const tomorrowExams = useMemo(() => examsOn(tomorrowKey), [data.exams, tomorrowKey]);

  const todayBirthdays = useMemo(() => birthdaysOn(data, todayKey), [data, todayKey]);
  const tomorrowBirthdays = useMemo(() => birthdaysOn(data, tomorrowKey), [data, tomorrowKey]);
  const soonBirthdays = useMemo(() => upcomingBirthdays(data, todayKey, 30).slice(0, 3), [data, todayKey]);

  // پاپ‌آپ تولد — یک‌بار در هر روز
  const [bdayOpen, setBdayOpen] = useState(false);
  useEffect(() => {
    if (!ready) return;
    (async () => {
      const seen = await loadJSON<string>('modiryar.birthdayPopup.v1', '');
      if (seen === todayKey) return;
      if (todayBirthdays.length === 0) return;
      setBdayOpen(true);
      saveJSON('modiryar.birthdayPopup.v1', todayKey);
    })();
  }, [ready, todayKey, todayBirthdays.length]);

  const gradeStats = useMemo(() => {
    const map: Record<string, number> = {};
    data.classes.forEach((c) => { const g = c.grade || 'سایر'; map[g] = (map[g] || 0) + c.students.length; });
    return Object.entries(map);
  }, [data.classes]);

  const onRefresh = () => { setRefreshing(true); setTimeout(() => setRefreshing(false), 700); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
      {/* top bar — light, with easy-to-reach hamburger */}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 6, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={() => nav?.openMenu?.()} hitSlop={20} accessibilityLabel="باز کردن منو" style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 15, backgroundColor: pressed ? theme.primary : theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 2 })}>
          <Ionicons name="menu" size={26} color={theme.primary} />
        </Pressable>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications-outline" size={22} color={theme.subtext} />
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
          onAttend={() => goTab(1)}
        />

        {/* حلقهٔ پیشرفت کارهای امروز */}
        <TodayProgress checklists={data.checklists} onOpen={(id) => navigate('Checklist', { id })} />

        {/* جملهٔ روز */}
        <Stagger index={1} style={{ marginTop: 14 }}>
          <Card style={{ borderRadius: 20, padding: 14 }}>
            <Row gap={10} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="sparkles-outline" size={16} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={12.5} color={theme.subtext} style={{ lineHeight: 22 }}>{mgmtQuote}</T>
                {todayOccasion ? (
                  <Row gap={5} style={{ alignItems: 'center', marginTop: 8 }}>
                    <Ionicons name="flag-outline" size={12} color={theme.primary} />
                    <T size={11} weight="700" color={theme.primary}>امروز، روز {todayOccasion}</T>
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
            const d = c.items.filter((i) => i.status === 'done').length;
            return (
              <PressableScale key={c.id} onPress={() => navigate('Checklist', { id: c.id })} style={{ width: isTablet ? '23.5%' : '47%', flexGrow: 1 }}>
                <Card style={{ padding: 16, borderRadius: 22 }}>
                  <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                    <Ionicons name={c.icon as any} size={24} color={theme.primary} />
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

        {soonBirthdays.length > 0 && (
          <>
            <SectionHeader icon="gift-outline" title="تولدهای پیشِ رو" subtitle="۳۰ روز آینده" actionLabel="پرسنل" onAction={() => navigate('People')} />
            <Card style={{ padding: 0, borderRadius: 22 }}>
              {soonBirthdays.map((b, i) => (
                <View key={b.dateKey} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 13, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#F7C94828', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="gift" size={19} color="#E0A106" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={13} weight="700" numberOfLines={1}>{b.people.map((p) => p.name).join('، ')}</T>
                    <T size={10.5} color={theme.muted}>{weekDayNameOfKey(b.dateKey)} {shortDateLabel(b.dateKey)}</T>
                  </View>
                  <T size={11} weight="700" color="#E0A106">{toFa(b.people.length)} نفر</T>
                </View>
              ))}
            </Card>
          </>
        )}

        {/* students by grade */}
        <SectionHeader
          icon="school-outline"
          title="دانش‌آموزان به تفکیک پایه"
          subtitle="تعداد دانش‌آموزان در هر پایه تحصیلی"
          actionLabel="آموزش"
          onAction={() => goTab(1)}
        />
        {gradeStats.length === 0 ? (
          <Card style={{ borderRadius: 22 }}>
            <Row gap={10}><Ionicons name="people-outline" size={20} color={theme.muted} /><T color={theme.muted} style={{ flex: 1 }}>دانش‌آموزی ثبت نشده است.</T></Row>
          </Card>
        ) : (
          <Card style={{ padding: 0, borderRadius: 22 }}>
            {gradeStats.map(([g, n], i) => (
              <View key={g} style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
                <Row gap={12}><View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="school-outline" size={21} color={theme.primary} /></View><T weight="700">پایه {g}</T></Row>
                <T weight="800" color={theme.primary}>{toFa(n)} نفر</T>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      <BirthdayModal people={bdayOpen ? todayBirthdays : []} onClose={() => setBdayOpen(false)} />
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
