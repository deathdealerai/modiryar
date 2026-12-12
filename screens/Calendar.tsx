import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { useTourTarget } from '../components/tour/registry';
import { T, Card, Row, FAB, Sheet, Field, Button, useTheme, useLayout, SelectRow } from '../components/ui';
import { TimeField } from '../components/Fields';
import { useStore, uid, CalEvent } from '../lib/store';
import { todayJalali, jMonths, jWeekShort, jMonthLength, toGregorian, toJalali, jalaliWeekDay, jalaliKey, toFa, formatJalali, jWeekDays } from '../lib/persian';
import { syncAlarms, alarmsSupported } from '../lib/alarms';

const HOLIDAYS: Record<string, string> = {
  '01-01': 'عید نوروز', '01-02': 'عید نوروز', '01-03': 'عید نوروز', '01-04': 'عید نوروز',
  '01-12': 'روز جمهوری اسلامی', '01-13': 'روز طبیعت', '03-14': 'رحلت امام خمینی', '03-15': 'قیام ۱۵ خرداد',
  '11-22': 'پیروزی انقلاب', '12-29': 'ملی شدن نفت',
};

// مناسبت‌های رسمی و آموزشی (تقویم شمسی ثابت)
export const OCCASIONS: Record<string, string> = {
  '01-01': 'آغاز سال نو', '01-12': 'روز جمهوری اسلامی ایران', '01-13': 'روز طبیعت',
  '02-01': 'بزرگداشت سعدی', '02-10': 'روز ملی خلیج فارس', '02-12': 'روز معلم',
  '02-25': 'بزرگداشت فردوسی', '03-14': 'رحلت امام خمینی (ره)', '03-15': 'قیام ۱۵ خرداد',
  '06-31': 'آغاز هفته دفاع مقدس', '07-01': 'بازگشایی مدارس و آغاز سال تحصیلی',
  '07-05': 'روز بزرگداشت حافظ', '07-08': 'بزرگداشت مولوی', '07-13': 'روز نیروی انتظامی',
  '07-14': 'روز دامپزشکی', '07-20': 'بزرگداشت حافظ', '07-24': 'روز ملی پارالمپیک',
  '08-08': 'روز نوجوان و بسیج دانش‌آموزی', '08-13': 'روز دانش‌آموز', '08-14': 'روز فرهنگ عمومی',
  '08-24': 'روز کتاب و کتابخوانی', '08-26': 'روز کیفیت',
  '09-05': 'روز بسیج مستضعفان', '09-07': 'روز نیروی دریایی', '09-13': 'روز بیمه',
  '09-16': 'روز دانشجو', '09-20': 'روز جهانی معلولان', '09-25': 'هفته پژوهش و روز پژوهش',
  '09-26': 'روز حمل‌ونقل و رانندگی', '09-30': 'شب یلدا (شب چله)',
  '10-05': 'روز ایمنی در برابر زلزله', '10-09': 'روز بصیرت و میثاق امت با ولایت',
  '10-13': 'روز جهانی زبان مادری', '10-19': 'قیام خونین مردم قم', '10-20': 'روز صنعت پتروشیمی',
  '11-12': 'بازگشت امام خمینی (ره) و آغاز دهه فجر', '11-19': 'روز نیروی هوایی',
  '11-22': 'پیروزی انقلاب اسلامی', '11-29': 'روز اقتصاد مقاومتی',
  '12-05': 'روز بزرگداشت خواجه نصیر و روز مهندس', '12-15': 'روز درختکاری',
  '12-25': 'روز بزرگداشت پروین اعتصامی', '12-29': 'روز ملی شدن صنعت نفت',
};

export function Calendar() {
  // اهداف راهنمای تصویری
  const tMonth = useTourTarget('cal-month');
  const tUpcoming = useTourTarget('cal-upcoming');
  const tDay = useTourTarget('cal-day');
  const tFab = useTourTarget('cal-fab');
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const [ty, tm, td] = todayJalali();
  const [view, setView] = useState({ y: ty, m: tm });
  const [selected, setSelected] = useState(td);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CalEvent>({ id: '', dateKey: '', title: '', type: 'event', time: '' });
  const [toast, setToast] = useState('');
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 4200); };

  const len = jMonthLength(view.y, view.m);
  const [gy, gmo, gd] = toGregorian(view.y, view.m, 1);
  const firstWd = jalaliWeekDay(gy, gmo, gd); // 0=sat
  const cells = useMemo(() => {
    const arr: (number | null)[] = [];
    for (let i = 0; i < firstWd; i++) arr.push(null);
    for (let d = 1; d <= len; d++) arr.push(d);
    return arr;
  }, [firstWd, len]);

  const prevMonth = () => setView((v) => (v.m === 1 ? { y: v.y - 1, m: 12 } : { y: v.y, m: v.m - 1 }));
  const nextMonth = () => setView((v) => (v.m === 12 ? { y: v.y + 1, m: 1 } : { y: v.y, m: v.m + 1 }));

  const selKey = jalaliKey(view.y, view.m, selected);
  const dayEvents = data.events.filter((e) => e.dateKey === selKey);
  const monthHoliday = (d: number) => HOLIDAYS[`${String(view.m).padStart(2, '0')}-${String(d).padStart(2, '0')}`];
  const selHoliday = monthHoliday(selected);

  const save = async () => {
    if (!form.title.trim()) return;
    const id = uid();
    const nextEvents = [...data.events, { ...form, id, dateKey: selKey }];
    update((d) => ({ ...d, events: nextEvents }));
    // آلارم: زمان‌بندی در سیستم‌عامل تا حتی با بسته بودن برنامه هم زنگ بخورد
    if (form.type === 'alarm') {
      const res = await syncAlarms(nextEvents, {
        vibrate: data.calendarSettings?.alarmVibrate !== false,
        sound: data.calendarSettings?.alarmSound !== false,
        requestPermission: true,
      });
      flash(res.supported ? `آلارم ثبت شد — ${res.message}` : 'آلارم ثبت شد؛ اعلان پس‌زمینه فقط در نسخهٔ نصب‌شده روی گوشی کار می‌کند.');
    }
    setOpen(false);
  };
  const remove = (id: string) => {
    const nextEvents = data.events.filter((e) => e.id !== id);
    update((d) => ({ ...d, events: nextEvents }));
    void syncAlarms(nextEvents, { vibrate: true, sound: true });
  };
  const add = () => { setForm({ id: '', dateKey: selKey, title: '', type: 'event', time: '' }); setOpen(true); };

  const typeMeta: Record<string, { label: string; icon: string; color: string }> = {
    event: { label: 'رویداد', icon: 'bookmark', color: theme.primary },
    holiday: { label: 'تعطیلی', icon: 'flag', color: theme.danger },
    alarm: { label: 'آلارم', icon: 'alarm', color: theme.warning },
  };

  // مناسبت‌های رسمی و آموزشی ۳۰ روز آینده
  const upcoming = useMemo(() => {
    const [gy0, gm0, gd0] = toGregorian(ty, tm, td);
    const base = new Date(gy0, gm0 - 1, gd0);
    const out: { key: string; jy: number; jm: number; jd: number; weekday: string; title: string; official: boolean }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const [ny, nm, nd] = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
      const mmdd = `${String(nm).padStart(2, '0')}-${String(nd).padStart(2, '0')}`;
      const occ = OCCASIONS[mmdd];
      if (occ) out.push({ key: jalaliKey(ny, nm, nd), jy: ny, jm: nm, jd: nd, weekday: jWeekDays[jalaliWeekDay(d.getFullYear(), d.getMonth() + 1, d.getDate())], title: occ, official: !!HOLIDAYS[mmdd] });
    }
    return out;
  }, [ty, tm, td]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="تقویم رسمی" subtitle="رویدادها، تعطیلات و آلارم‌ها" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {!!toast && (
          <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft }}>
            <Row gap={8} style={{ alignItems: 'center' }}>
              <Ionicons name={alarmsSupported() ? 'alarm-outline' : 'information-circle-outline'} size={18} color={theme.primary} />
              <T size={12.5} weight="700" color={theme.primary} style={{ flex: 1, lineHeight: 20 }}>{toast}</T>
            </Row>
          </Card>
        )}
        <View ref={tMonth} collapsable={false}>
        <Card>
          <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <Pressable onPress={prevMonth} style={{ padding: 6 }}><Ionicons name="chevron-forward" size={22} color={theme.primary} /></Pressable>
            <T weight="800" size={17}>{jMonths[view.m - 1]} {toFa(view.y)}</T>
            <Pressable onPress={nextMonth} style={{ padding: 6 }}><Ionicons name="chevron-back" size={22} color={theme.primary} /></Pressable>
          </Row>
          <View style={{ flexDirection: 'row-reverse' }}>
            {jWeekShort.map((w, i) => (
              <View key={i} style={{ flex: 1, alignItems: 'center', paddingBottom: 6 }}><T size={12} weight="700" color={i === 5 ? theme.danger : theme.muted}>{w}</T></View>
            ))}
          </View>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap' }}>
            {cells.map((c, idx) => {
              if (c === null) return <View key={idx} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />;
              const isToday = c === td && view.m === tm && view.y === ty;
              const isSel = c === selected;
              const col = idx % 7;
              const isFriday = col === 6;
              const hol = monthHoliday(c);
              const hasEvent = data.events.some((e) => e.dateKey === jalaliKey(view.y, view.m, c));
              return (
                <Pressable key={idx} onPress={() => setSelected(c)} style={{ width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: isSel ? theme.primary : isToday ? theme.primarySoft : 'transparent' }}>
                    <T weight={isToday || isSel ? '800' : '500'} color={isSel ? '#fff' : (isFriday || hol) ? theme.danger : theme.text}>{toFa(c)}</T>
                    {hasEvent && <View style={{ position: 'absolute', bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: isSel ? '#fff' : theme.warning }} />}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>
        </View>

        <View ref={tUpcoming} collapsable={false}>
        <Row gap={8} style={{ marginTop: 20, marginBottom: 10 }}>
          <Ionicons name="sparkles-outline" size={18} color={theme.primary} />
          <T weight="800" size={16} face="body">مناسبت‌های ۳۰ روز آینده</T>
        </Row>
        {upcoming.length === 0 ? (
          <Card><Row gap={10}><Ionicons name="calendar-clear-outline" size={20} color={theme.muted} /><T color={theme.muted}>در ۳۰ روز آینده مناسبت رسمی یا آموزشی ثبت‌شده‌ای وجود ندارد.</T></Row></Card>
        ) : (
          <Card style={{ padding: 0 }}>
            {upcoming.map((u, i) => (
              <Pressable key={u.key + i} onPress={() => { setView({ y: u.jy, m: u.jm }); setSelected(u.jd); }} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
                <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: u.official ? theme.danger + '18' : theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <T weight="800" size={17} color={u.official ? theme.danger : theme.primary}>{toFa(u.jd)}</T>
                  <T size={11.5} color={u.official ? theme.danger : theme.primary}>{jMonths[u.jm - 1]}</T>
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700">{u.title}</T>
                  <T size={12} color={theme.muted}>{u.weekday}{u.official ? ' • تعطیل رسمی' : ' • مناسبت'}</T>
                </View>
                <Ionicons name="chevron-back" size={18} color={theme.muted} />
              </Pressable>
            ))}
          </Card>
        )}

        </View>
        <View ref={tDay} collapsable={false}>
        <Row style={{ justifyContent: 'space-between', marginTop: 22, marginBottom: 8 }}>
          <T weight="800" size={16}>{formatJalali(view.y, view.m, selected)}</T>
        </Row>
        {selHoliday && (
          <Card style={{ marginBottom: 10, backgroundColor: theme.dark ? '#2A1620' : '#FEF2F2', borderColor: theme.danger + '40' }}>
            <Row gap={10}><Ionicons name="flag" size={20} color={theme.danger} /><T weight="700" color={theme.danger}>{selHoliday} (تعطیل رسمی)</T></Row>
          </Card>
        )}
        {dayEvents.length === 0 && !selHoliday ? (
          <Card><Row gap={10}><Ionicons name="calendar-clear-outline" size={20} color={theme.muted} /><T color={theme.muted}>برای این روز موردی ثبت نشده است.</T></Row></Card>
        ) : dayEvents.map((e) => {
          const meta = typeMeta[e.type];
          return (
            <Card key={e.id} style={{ marginBottom: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={10} style={{ flex: 1 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: meta.color + '22', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={meta.icon as any} size={20} color={meta.color} /></View>
                  <View style={{ flex: 1 }}><T weight="700">{e.title}</T><T size={12} color={theme.muted}>{meta.label}{e.time ? ` • ساعت ${toFa(e.time)}` : ''}</T></View>
                </Row>
                <Pressable onPress={() => remove(e.id)} hitSlop={8}><Ionicons name="trash-outline" size={20} color={theme.danger} /></Pressable>
              </Row>
            </Card>
          );
        })}
        </View>
      </ScrollView>
      <FAB innerRef={tFab} onPress={add} bottom={104} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="افزودن رویداد">
        <T size={13} color={theme.muted} style={{ marginBottom: 10 }}>تاریخ: {formatJalali(view.y, view.m, selected)}</T>
        <Field label="عنوان" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} placeholder="مثلاً جلسه شورا" />
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>نوع</T>
        <SelectRow options={[{ label: 'رویداد', value: 'event' }, { label: 'آلارم', value: 'alarm' }, { label: 'تعطیلی', value: 'holiday' }]} value={form.type} onChange={(v) => setForm({ ...form, type: v as any })} />
        <TimeField label="ساعت (اختیاری)" value={form.time || ''} onChange={(t) => setForm({ ...form, time: t })} />
        {form.type === 'alarm' && (
          <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft, borderColor: theme.primary + '30' }}>
            <Row gap={8}><Ionicons name="notifications-outline" size={18} color={theme.primary} /><T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>آلارم در زمان تعیین‌شده با اعلان، صدا و ویبره روی دستگاه اجرا می‌شود{alarmsSupported() ? ' — حتی اگر برنامه بسته باشد' : ' (در مرورگر فقط تا وقتی این صفحه باز است)'}.</T></Row>
          </Card>
        )}
        <Button label="ذخیره" icon="save-outline" onPress={save} />
      </Sheet>
    </View>
  );
}
