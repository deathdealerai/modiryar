import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, Button, Sheet, useTheme, useLayout, SelectRow } from '../components/ui';
import { useStore, AttendStatus } from '../lib/store';
import { toFa } from '../lib/persian';

export function Sida({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  const { contentWidth } = useLayout();
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '');
  const [showCsv, setShowCsv] = useState(false);
  const cls = data.classes.find((c) => c.id === classId);

  const rows = useMemo(() => {
    if (!cls) return [] as { name: string; present: number; absent: number; late: number; excused: number }[];
    return cls.students.map((st) => {
      const r = { name: st.name, present: 0, absent: 0, late: 0, excused: 0 };
      Object.values(data.attendance).forEach((day) => {
        const s = day[classId]?.[st.id] as AttendStatus | undefined;
        if (s) r[s]++;
      });
      return r;
    });
  }, [cls, classId, data.attendance]);

  const totals = rows.reduce((a, r) => ({ present: a.present + r.present, absent: a.absent + r.absent, late: a.late + r.late, excused: a.excused + r.excused }), { present: 0, absent: 0, late: 0, excused: 0 });

  const csv = useMemo(() => {
    const header = 'ردیف,نام دانش‌آموز,حاضر,غایب,تأخیر,موجه';
    const body = rows.map((r, i) => `${i + 1},${r.name},${r.present},${r.absent},${r.late},${r.excused}`);
    return [header, ...body].join('\n');
  }, [rows]);

  const Col = ({ children, w, header }: { children: React.ReactNode; w: number; header?: boolean }) => (
    <View style={{ width: w, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }}>
      <T size={13} weight={header ? '800' : '500'} color={header ? '#fff' : theme.text} center>{children}</T>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="اکسل سیدا" subtitle="گزارش حضور و غیاب قابل خروجی" onBack={onBack} />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.id }))} value={classId} onChange={setClassId} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={{ flexDirection: 'row-reverse', backgroundColor: theme.primary }}>
                <Col w={40} header>#</Col>
                <Col w={150} header>نام دانش‌آموز</Col>
                <Col w={60} header>حاضر</Col>
                <Col w={60} header>غایب</Col>
                <Col w={60} header>تأخیر</Col>
                <Col w={60} header>موجه</Col>
              </View>
              {rows.map((r, i) => (
                <View key={i} style={{ flexDirection: 'row-reverse', backgroundColor: i % 2 ? theme.cardAlt : theme.card, borderTopWidth: 1, borderTopColor: theme.border }}>
                  <Col w={40}>{toFa(i + 1)}</Col>
                  <View style={{ width: 150, paddingVertical: 10, paddingHorizontal: 10, justifyContent: 'center' }}><T size={13}>{r.name}</T></View>
                  <Col w={60}>{toFa(r.present)}</Col>
                  <Col w={60}>{toFa(r.absent)}</Col>
                  <Col w={60}>{toFa(r.late)}</Col>
                  <Col w={60}>{toFa(r.excused)}</Col>
                </View>
              ))}
              <View style={{ flexDirection: 'row-reverse', backgroundColor: theme.primarySoft, borderTopWidth: 2, borderTopColor: theme.primary }}>
                <View style={{ width: 190, paddingVertical: 10, paddingHorizontal: 10 }}><T size={13} weight="800" color={theme.primary}>جمع کل</T></View>
                <Col w={60}><T weight="800" color={theme.primary}>{toFa(totals.present)}</T></Col>
                <Col w={60}><T weight="800" color={theme.primary}>{toFa(totals.absent)}</T></Col>
                <Col w={60}><T weight="800" color={theme.primary}>{toFa(totals.late)}</T></Col>
                <Col w={60}><T weight="800" color={theme.primary}>{toFa(totals.excused)}</T></Col>
              </View>
            </View>
          </ScrollView>
        </Card>
        <Button label="خروجی متنی (CSV) برای سیدا" icon="download-outline" variant="soft" onPress={() => setShowCsv(true)} style={{ marginTop: 16 }} />
        <Card style={{ marginTop: 12 }}>
          <Row gap={8}><Ionicons name="information-circle-outline" size={18} color={theme.muted} /><T size={12} color={theme.muted} style={{ flex: 1 }}>این جدول بر اساس داده‌های حضور و غیاب ثبت‌شده ساخته می‌شود و برای ورود به سامانه سیدا قابل استفاده است.</T></Row>
        </Card>
      </ScrollView>
      <Sheet visible={showCsv} onClose={() => setShowCsv(false)} title="خروجی CSV">
        <T size={13} color={theme.muted} style={{ marginBottom: 10 }}>متن زیر را انتخاب و کپی کنید:</T>
        <TextInput value={csv} editable={false} multiline style={{ backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 14, color: theme.text, textAlign: 'left', fontFamily: 'monospace', minHeight: 200 }} />
      </Sheet>
    </View>
  );
}
