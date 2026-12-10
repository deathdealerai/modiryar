import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, Pill, useTheme, useLayout, SelectRow, SectionHeader, SearchField } from '../components/ui';
import { useStore, uid, Exam } from '../lib/store';
import { toFa } from '../lib/persian';

export function Exams({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [form, setForm] = useState<Exam>({ id: '', subject: '', className: '', date: '', time: '', type: 'میان‌ترم', done: false });

  const filtered = useMemo(() => {
    const s = q.trim();
    const list = s ? data.exams.filter((e) => `${e.subject} ${e.className} ${e.type}`.includes(s)) : data.exams;
    return [...list].sort((a, b) => (a.done === b.done ? a.date.localeCompare(b.date) : a.done ? 1 : -1));
  }, [data.exams, q]);
  const upcoming = filtered.filter((e) => !e.done);
  const doneList = filtered.filter((e) => e.done);

  const save = () => { if (!form.subject.trim()) return; update((d) => { const exists = d.exams.some((e) => e.id === form.id); return { ...d, exams: exists ? d.exams.map((e) => (e.id === form.id ? form : e)) : [...d.exams, { ...form, id: uid() }] }; }); setOpen(false); };
  const remove = (id: string) => update((d) => ({ ...d, exams: d.exams.filter((e) => e.id !== id) }));
  const toggle = (id: string) => update((d) => ({ ...d, exams: d.exams.map((e) => (e.id === id ? { ...e, done: !e.done } : e)) }));

  const ExamCard = ({ e }: { e: Exam }) => (
    <Card style={{ marginBottom: 10, paddingVertical: 13, opacity: e.done ? 0.72 : 1 }} onPress={() => toggle(e.id)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={12} style={{ flex: 1 }}>
          <View style={{ width: 38, height: 38, borderRadius: 12, borderWidth: 2, borderColor: e.done ? theme.success : theme.border, backgroundColor: e.done ? theme.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {e.done ? <Ionicons name="checkmark" size={20} color="#fff" /> : <Ionicons name="document-text-outline" size={18} color={theme.muted} />}
          </View>
          <View style={{ flex: 1 }}>
            <T weight="700" size={15.5} color={e.done ? theme.subtext : theme.text} numberOfLines={1} style={{ textDecorationLine: e.done ? 'line-through' : 'none' }}>{e.subject}</T>
            <T size={12} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>{e.className} • {toFa(e.date)}{e.time ? ` • ${toFa(e.time)}` : ''}</T>
          </View>
        </Row>
        <Row gap={10}>
          <Pill label={e.type} color={theme.accent} bg={theme.accent + '18'} />
          <Pressable onPress={() => remove(e.id)} hitSlop={10} accessibilityLabel="حذف"><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
        </Row>
      </Row>
    </Card>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="برنامه امتحانی" subtitle="برنامه و زمان‌بندی آزمون‌ها" onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجوی درس، کلاس یا نوع آزمون" />
        {filtered.length === 0 ? (
          <EmptyState icon="document-text-outline" title={q ? 'نتیجه‌ای پیدا نشد' : 'امتحانی ثبت نشده'} subtitle={q ? 'عبارت دیگری را امتحان کنید' : 'با دکمه + امتحان جدید اضافه کنید'} />
        ) : (
          <>
            <SectionHeader icon="time-outline" title="در پیش" subtitle={`${toFa(upcoming.length)} آزمون`} />
            {upcoming.length === 0 ? <T size={13} color={theme.muted} style={{ marginBottom: 6 }}>آزمون پیش‌رویی نیست.</T> : upcoming.map((e) => <ExamCard key={e.id} e={e} />)}
            {doneList.length > 0 && (
              <>
                <SectionHeader icon="checkmark-done-outline" title="برگزارشده" subtitle={`${toFa(doneList.length)} آزمون`} />
                {doneList.map((e) => <ExamCard key={e.id} e={e} />)}
              </>
            )}
          </>
        )}
      </ScrollView>
      <FAB onPress={() => { setForm({ id: '', subject: '', className: data.classes[0]?.name || '', date: '', time: '', type: 'میان‌ترم', done: false }); setOpen(true); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="امتحان جدید">
        <Field label="نام درس" value={form.subject} onChangeText={(t) => setForm({ ...form, subject: t })} placeholder="ریاضی" />
        <Field label="کلاس" value={form.className} onChangeText={(t) => setForm({ ...form, className: t })} placeholder="۷/۱ الف" />
        <Row gap={12}>
          <View style={{ flex: 1.4 }}><Field label="تاریخ" value={form.date} onChangeText={(t) => setForm({ ...form, date: t })} placeholder="1405-09-20" /></View>
          <View style={{ flex: 1 }}><Field label="ساعت" value={form.time} onChangeText={(t) => setForm({ ...form, time: t })} placeholder="10:00" /></View>
        </Row>
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>نوع آزمون</T>
        <SelectRow options={['میان‌ترم', 'پایان‌ترم', 'کوئیز', 'مستمر'].map((v) => ({ label: v, value: v }))} value={form.type} onChange={(v) => setForm({ ...form, type: v })} />
        <Button label="ذخیره" icon="save-outline" onPress={save} />
      </Sheet>
    </View>
  );
}
