import React, { useEffect, useState } from 'react';
import { View, Modal, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T, Row, Button, useTheme } from './ui';
import { Confetti } from './motion';
import { BirthdayPerson, ageLabel } from '../lib/birthday';
import { toFa } from '../lib/persian';

/** پاپ‌آپ تبریک تولد — با باز شدن برنامه، اگر امروز تولد کسی باشد نمایش داده می‌شود */
export function BirthdayModal({ people, onClose }: { people: BirthdayPerson[]; onClose: () => void }) {
  const theme = useTheme();
  const [n, setN] = useState(0);
  const visible = people.length > 0;

  useEffect(() => {
    if (visible) {
      setN((x) => x + 1);
      const t = setTimeout(() => setN((x) => x + 1), 900);
      return () => clearTimeout(t);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(18,12,48,0.55)', alignItems: 'center', justifyContent: 'center', padding: 22 }}>
        <Confetti trigger={n} colors={[theme.primary, '#F7C948', '#49C6A0', '#F06A9B', '#7BC4F7']} />
        <View style={{ width: '100%', maxWidth: 420, backgroundColor: theme.card, borderRadius: 26, padding: 20, borderWidth: 1, borderColor: theme.border }}>
          <View style={{ alignItems: 'center' }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#F7C94822', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="gift" size={32} color="#E0A106" />
            </View>
            <T size={19} weight="800" center style={{ marginTop: 12 }}>تولد مبارک! 🎂</T>
            <T size={12.5} color={theme.muted} center style={{ marginTop: 4 }}>
              {people.length === 1 ? 'امروز تولد یکی از اعضای مدرسه است' : `امروز تولد ${toFa(people.length)} نفر از اعضای مدرسه است`}
            </T>
          </View>

          <View style={{ marginTop: 14, gap: 8 }}>
            {people.map((p) => (
              <Row key={`${p.kind}-${p.id}`} gap={10} style={{ alignItems: 'center', backgroundColor: theme.cardAlt, borderRadius: 16, padding: 12 }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: p.kind === 'student' ? theme.accent + '22' : theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={p.kind === 'student' ? 'school-outline' : 'id-card-outline'} size={19} color={p.kind === 'student' ? theme.accent : theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T size={14.5} weight="800">{p.name}</T>
                  <T size={11.5} color={theme.muted}>
                    {p.kind === 'student' ? 'دانش‌آموز' : 'پرسنل'}{p.extra ? ` • ${p.extra}` : ''}{p.age ? ` • ${ageLabel(p.age)}` : ''}
                  </T>
                </View>
                <Ionicons name="balloon-outline" size={20} color="#E0A106" />
              </Row>
            ))}
          </View>

          <Button label="تبریک و ادامه" icon="checkmark-circle" style={{ marginTop: 16 }} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
