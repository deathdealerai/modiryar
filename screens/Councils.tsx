import React from 'react';
import { View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, IconCircle, useTheme, useLayout, EmptyState, Button } from '../components/ui';
import { useStore } from '../lib/store';
import { toFa } from '../lib/persian';

export function Councils({ onBack, open }: { onBack: () => void; open: (id: string) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  const { contentWidth } = useLayout();
  // اگر شوراها به هر دلیلی (پشتیبان قدیمی، حذف دادهٔ نمونه در نسخه‌های قبل) خالی باشند
  const { update } = useStore();
  const restoreCouncils = () =>
    update((d) => ({
      ...d,
      councils: [
        { id: 'co1', name: 'شورای مدرسه', icon: 'school-outline', members: '', memberSource: 'personnel', memberIds: [], studentMemberIds: [], sessions: [] },
        { id: 'co2', name: 'شورای دبیران', icon: 'people-outline', members: '', memberSource: 'personnel', memberIds: [], studentMemberIds: [], sessions: [] },
        { id: 'co3', name: 'شورای دانش‌آموزی', icon: 'happy-outline', members: '', memberSource: 'students', memberIds: [], studentMemberIds: [], sessions: [] },
        { id: 'co4', name: 'انجمن اولیا و مربیان', icon: 'home-outline', members: 'مدیر، نمایندگان اولیا، نماینده معلمان', sessions: [] },
        { id: 'co5', name: 'شورای مالی', icon: 'cash-outline', members: 'مدیر، معاون اجرایی، نماینده انجمن اولیا', sessions: [] },
      ],
    }));
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="شوراها" subtitle="پنج شورا و صورتجلسات" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {data.councils.length === 0 && (
          <EmptyState
            icon="people-circle-outline"
            title="شورایی ثبت نشده"
            subtitle="پنج شورای مدرسه (مدرسه، دبیران، دانش‌آموزی، انجمن اولیا و مربیان، مالی) با یک ضربه بازمی‌گردند."
            action={<Button label="ساختن پنج شورای پیش‌فرض" icon="add" onPress={restoreCouncils} />}
          />
        )}
        {data.councils.map((c) => (
          <Card key={c.id} accessibilityLabel={c.name} style={{ marginBottom: 12 }} onPress={() => open(c.id)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <IconCircle name={c.icon} color={theme.primary} bg={theme.primarySoft} size={22} />
                <View style={{ flex: 1 }}><T weight="700" size={16}>{c.name}</T><T size={12} color={theme.muted}>{toFa(c.sessions.length)} صورتجلسه</T></View>
              </Row>
              <Ionicons name="chevron-back" size={22} color={theme.muted} />
            </Row>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}
