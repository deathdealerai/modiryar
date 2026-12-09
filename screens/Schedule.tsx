import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SelectRow, Dropdown } from '../components/ui';
import { useStore, uid, ScheduleItem } from '../lib/store';
import { toFa } from '../lib/persian';

const DAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه'];

export function Schedule() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const [day, setDay] = useState(0);
  const year = data.academicYear;
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ScheduleItem>({ id: '', day: 0, period: 1, subject: '', className: '', room: '', teacher: '', year });

  const items = data.schedule.filter((s) => s.day === day && (s.year || data.academicYear) === year).sort((a, b) => a.period - b.period);

  const save = () => {
    if (!form.subject.trim()) return;
    update((d) => {
      const exists = d.schedule.some((s) => s.id === form.id);
      const schedule = exists ? d.schedule.map((s) => (s.id === form.id ? form : s)) : [...d.schedule, { ...form, id: uid() }];
      return { ...d, schedule };
    });
    setOpen(false);
  };
  const remove = (id: string) => update((d) => ({ ...d, schedule: d.schedule.filter((s) => s.id !== id) }));
  const add = () => { setForm({ id: '', day, period: (items.length + 1), subject: '', className: '', room: '', teacher: '', year }); setOpen(true); };
  const edit = (it: ScheduleItem) => { setForm({ ...it, year: it.year || data.academicYear }); setOpen(true); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="برنامه کلاسی" subtitle={`سال تحصیلی ${toFa(year)}`} />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Dropdown options={DAYS.map((d, i) => ({ label: d, value: String(i) }))} value={String(day)} onChange={(v) => setDay(Number(v))} title="انتخاب روز هفته" placeholder="انتخاب روز هفته" />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {items.length === 0 ? (
          <EmptyState icon="calendar-outline" title="برنامه‌ای ثبت نشده" subtitle={`برای ${DAYS[day]} در سال ${toFa(year)} زنگی اضافه کنید`} />
        ) : items.map((it) => (
          <Card key={it.id} style={{ marginBottom: 10 }} onPress={() => edit(it)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={10} color={theme.primary}>زنگ</T><T weight="800" color={theme.primary}>{toFa(it.period)}</T>
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700" size={16}>{it.subject}</T>
                  <T size={12} color={theme.muted}>{it.className}{it.room ? ` • کلاس ${it.room}` : ''}{it.teacher ? ` • ${it.teacher}` : ''}</T>
                </View>
              </Row>
              <Pressable onPress={() => remove(it.id)} hitSlop={8}><Ionicons name="trash-outline" size={20} color={theme.danger} /></Pressable>
            </Row>
          </Card>
        ))}
      </ScrollView>
      <FAB onPress={add} bottom={104} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش زنگ' : 'افزودن زنگ'}>
        <Field label="نام درس" value={form.subject} onChangeText={(t) => setForm({ ...form, subject: t })} placeholder="مثلاً ریاضی" />
        <Field label="کلاس" value={form.className} onChangeText={(t) => setForm({ ...form, className: t })} placeholder="۷ٰ١ الف" />
        <Field label="دبیر (اختیاری)" value={form.teacher || ''} onChangeText={(t) => setForm({ ...form, teacher: t })} placeholder="نام دبیر" />
        <Row gap={12}>
          <View style={{ flex: 1 }}><Field label="شماره زنگ" value={String(form.period)} onChangeText={(t) => setForm({ ...form, period: Number(t.replace(/[^0-9]/g, '')) || 1 })} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="شماره کلاس" value={form.room} onChangeText={(t) => setForm({ ...form, room: t })} placeholder="۱۰۲" /></View>
        </Row>
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>روز هفته</T>
        <SelectRow options={DAYS.map((d, i) => ({ label: d, value: String(i) }))} value={String(form.day)} onChange={(v) => setForm({ ...form, day: Number(v) })} />
        <Button label="ذخیره" icon="save-outline" onPress={save} style={{ marginTop: 8 }} />
      </Sheet>
    </View>
  );
}
