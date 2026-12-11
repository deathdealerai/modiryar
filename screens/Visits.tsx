import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, Pill, useTheme, useLayout, SectionHeader, SearchField } from '../components/ui';
import { DateField } from '../components/Fields';
import { useStore, uid, Visit, filterYear } from '../lib/store';
import { toFa } from '../lib/persian';

export function Visits({ onBack, embedded = false }: { onBack?: () => void; embedded?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [form, setForm] = useState<Visit>({ id: '', name: '', reason: '', date: '', status: 'pending' });

  const filtered = useMemo(() => {
    const s = q.trim();
    const mine = filterYear(data.visits, data.academicYear);
    return s ? mine.filter((v) => `${v.name} ${v.reason} ${v.date}`.includes(s)) : mine;
  }, [data.visits, data.academicYear, q]);
  const pending = filtered.filter((v) => v.status !== 'done');
  const handled = filtered.filter((v) => v.status === 'done');

  const save = () => { if (!form.name.trim()) return; update((d) => ({ ...d, visits: [{ ...form, id: uid(), year: d.academicYear }, ...d.visits] })); setOpen(false); };
  const remove = (id: string) => update((d) => ({ ...d, visits: d.visits.filter((e) => e.id !== id) }));
  const toggle = (id: string) => update((d) => ({ ...d, visits: d.visits.map((e) => (e.id === id ? { ...e, status: e.status === 'done' ? 'pending' : 'done' } : e)) }));

  const VisitCard = ({ v }: { v: Visit }) => (
    <Card style={{ marginBottom: 10, paddingVertical: 13 }} onPress={() => toggle(v.id)}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={12} style={{ flex: 1 }}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="id-card-outline" size={19} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <T weight="700" numberOfLines={1}>{v.name}</T>
            <T size={12} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>{v.reason} • {toFa(v.date)}</T>
          </View>
        </Row>
        <Row gap={10}>
          <Pill label={v.status === 'done' ? 'رسیدگی شد' : 'در انتظار'} color={v.status === 'done' ? theme.success : theme.warning} bg={(v.status === 'done' ? theme.success : theme.warning) + '18'} />
          <Pressable onPress={() => remove(v.id)} hitSlop={10} accessibilityLabel="حذف"><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
        </Row>
      </Row>
    </Card>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && <Header title="مراجعات" subtitle="ثبت مراجعات حضوری" onBack={onBack} />}
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: embedded ? 12 : 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجوی نام یا علت مراجعه" />
        {filtered.length === 0 ? (
          <EmptyState icon="walk-outline" title={q ? 'نتیجه‌ای پیدا نشد' : 'مراجعه‌ای ثبت نشده'} subtitle={q ? 'عبارت دیگری را امتحان کنید' : 'با دکمه + مراجعهٔ جدید ثبت کنید'} />
        ) : (
          <>
            <SectionHeader icon="hourglass-outline" title="در انتظار رسیدگی" subtitle={`${toFa(pending.length)} مورد`} />
            {pending.length === 0 ? <T size={13} color={theme.muted} style={{ marginBottom: 6 }}>همهٔ مراجعات رسیدگی شده‌اند.</T> : pending.map((v) => <VisitCard key={v.id} v={v} />)}
            {handled.length > 0 && (
              <>
                <SectionHeader icon="checkmark-done-outline" title="رسیدگی‌شده" subtitle={`${toFa(handled.length)} مورد`} />
                {handled.map((v) => <VisitCard key={v.id} v={v} />)}
              </>
            )}
          </>
        )}
      </ScrollView>
      <FAB onPress={() => { setForm({ id: '', name: '', reason: '', date: '', status: 'pending' }); setOpen(true); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="مراجعه جدید">
        <Field label="نام مراجعه‌کننده" value={form.name} onChangeText={(t) => setForm({ ...form, name: t })} />
        <Field label="علت مراجعه" value={form.reason} onChangeText={(t) => setForm({ ...form, reason: t })} placeholder="دریافت کارنامه" multiline />
        <DateField label="تاریخ" value={form.date} onChange={(k) => setForm({ ...form, date: k })} />
        <Button label="ذخیره" icon="save-outline" onPress={save} />
      </Sheet>
    </View>
  );
}
