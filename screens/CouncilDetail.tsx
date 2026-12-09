import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SectionHeader } from '../components/ui';
import { useStore, uid, CouncilSession } from '../lib/store';
import { toFa, todayJalali, jalaliKey } from '../lib/persian';

export function CouncilDetail({ councilId, onBack }: { councilId: string; onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const council = data.councils.find((c) => c.id === councilId)!;
  const [open, setOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [members, setMembers] = useState(council.members || '');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [agenda, setAgenda] = useState('');
  const [attendees, setAttendees] = useState('');
  const [absentees, setAbsentees] = useState('');
  const [decisions, setDecisions] = useState('');

  const save = () => {
    if (!title.trim()) return;
    const decs = decisions.split('\n').map((s) => s.trim()).filter(Boolean).map((text) => ({ id: uid(), text }));
    const session: CouncilSession = { id: uid(), title, date, agenda, attendees, absentees, decisions: decs };
    update((d) => ({ ...d, councils: d.councils.map((c) => (c.id === councilId ? { ...c, sessions: [session, ...c.sessions] } : c)) }));
    setTitle(''); setDate(''); setAgenda(''); setAttendees(''); setAbsentees(''); setDecisions(''); setOpen(false);
  };
  const remove = (sid: string) => update((d) => ({ ...d, councils: d.councils.map((c) => (c.id === councilId ? { ...c, sessions: c.sessions.filter((s) => s.id !== sid) } : c)) }));
  const saveMembers = () => { update((d) => ({ ...d, councils: d.councils.map((c) => (c.id === councilId ? { ...c, members } : c)) })); setMembersOpen(false); };
  const add = () => { const [y, m, dd] = todayJalali(); setDate(jalaliKey(y, m, dd)); setOpen(true); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title={council.name} subtitle="صورتجلسات و مصوبات" onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft, borderColor: theme.primary + '30' }} onPress={() => { setMembers(council.members || ''); setMembersOpen(true); }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={10} style={{ flex: 1 }}><Ionicons name="people-circle-outline" size={22} color={theme.primary} /><View style={{ flex: 1 }}><T weight="700" color={theme.primary}>اعضای شورا</T><T size={12} color={theme.subtext}>{council.members || 'تعریف نشده — برای افزودن لمس کنید'}</T></View></Row>
            <Ionicons name="create-outline" size={20} color={theme.primary} />
          </Row>
        </Card>

        <SectionHeader icon="reader-outline" title="صورتجلسات" subtitle={`${toFa(council.sessions.length)} جلسه ثبت‌شده`} />
        {council.sessions.length === 0 ? <EmptyState icon="reader-outline" title="صورتجلسه‌ای ثبت نشده" subtitle="اولین صورتجلسه را اضافه کنید" /> : council.sessions.map((s) => (
          <Card key={s.id} style={{ marginBottom: 12 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <View style={{ flex: 1 }}><T weight="800" size={16}>{s.title}</T>{!!s.date && <T size={12} color={theme.muted}>تاریخ: {toFa(s.date)}</T>}</View>
              <Pressable onPress={() => remove(s.id)} hitSlop={8}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
            </Row>
            {!!s.agenda && <Row gap={6} style={{ marginBottom: 8, alignItems: 'flex-start' }}><Ionicons name="list-outline" size={15} color={theme.muted} style={{ marginTop: 2 }} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>دستورجلسه: {s.agenda}</T></Row>}
            {!!s.attendees && <Row gap={6} style={{ marginBottom: 6, alignItems: 'flex-start' }}><Ionicons name="checkmark-circle-outline" size={15} color={theme.success} style={{ marginTop: 2 }} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>حاضران: {s.attendees}</T></Row>}
            {!!s.absentees && <Row gap={6} style={{ marginBottom: 8, alignItems: 'flex-start' }}><Ionicons name="close-circle-outline" size={15} color={theme.danger} style={{ marginTop: 2 }} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>غایبان: {s.absentees}</T></Row>}
            {s.decisions.length > 0 && <T size={12} weight="700" color={theme.muted} style={{ marginBottom: 6 }}>مصوبات:</T>}
            {s.decisions.map((d, i) => (
              <Row key={d.id} gap={8} style={{ marginBottom: 6, alignItems: 'flex-start' }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}><T size={11} weight="700" color={theme.primary}>{toFa(i + 1)}</T></View>
                <T size={14} style={{ flex: 1 }} color={theme.subtext}>{d.text}</T>
              </Row>
            ))}
          </Card>
        ))}
      </ScrollView>
      <FAB onPress={add} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="صورتجلسه جدید">
        <Field label="عنوان جلسه" value={title} onChangeText={setTitle} placeholder="جلسه شماره ۱" />
        <Field label="تاریخ" value={date} onChangeText={setDate} placeholder="1405-09-10" />
        <Field label="دستورجلسات" value={agenda} onChangeText={setAgenda} placeholder="موضوعات مطرح‌شده در جلسه" multiline />
        <Field label="حاضران" value={attendees} onChangeText={setAttendees} placeholder="نام اعضای حاضر" multiline />
        <Field label="غایبان" value={absentees} onChangeText={setAbsentees} placeholder="نام اعضای غایب" multiline />
        <Field label="مصوبات (هر مورد در یک خط)" value={decisions} onChangeText={setDecisions} placeholder={'مصوبه اول\nمصوبه دوم'} multiline />
        <Button label="ثبت صورتجلسه" icon="save-outline" onPress={save} />
      </Sheet>
      <Sheet visible={membersOpen} onClose={() => setMembersOpen(false)} title="اعضای شورا">
        <Field label="فهرست اعضا" value={members} onChangeText={setMembers} placeholder="نام و سمت اعضای شورا" multiline />
        <Button label="ذخیره" icon="save-outline" onPress={saveMembers} />
      </Sheet>
    </View>
  );
}
