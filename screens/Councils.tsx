import React from 'react';
import { View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, IconCircle, useTheme, useLayout } from '../components/ui';
import { useStore } from '../lib/store';
import { toFa } from '../lib/persian';

export function Councils({ onBack, open }: { onBack: () => void; open: (id: string) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  const { contentWidth } = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="شوراها" subtitle="پنج شورا و صورتجلسات" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {data.councils.map((c) => (
          <Card key={c.id} style={{ marginBottom: 12 }} onPress={() => open(c.id)}>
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
