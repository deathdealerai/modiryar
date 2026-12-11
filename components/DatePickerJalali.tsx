import React, { useMemo, useState } from 'react';
import { View, Pressable, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T, useTheme } from './ui';
import { toFa, toGregorian, jalaliWeekDay, jMonthLength, jMonths, jWeekShort, jalaliKey, todayJalali, parseKey, todayKeyJ } from '../lib/persian';

/**
 * انتخابگر تاریخ شمسی — نمایش ماهانه با هفتهٔ شروع‌شده از شنبه.
 * مقدار ورودی/خروجی: کلید تاریخ شمسی به شکل 1405-09-19
 */
export function DatePickerJalali({ visible, value, onClose, onPick, title = 'انتخاب تاریخ' }: {
  visible: boolean;
  value: string;
  onClose: () => void;
  onPick: (key: string) => void;
  title?: string;
}) {
  const theme = useTheme();
  const [ty, tm] = useMemo(() => {
    try {
      const [y, m] = parseKey(value || todayKeyJ());
      return [y, m];
    } catch {
      const [y, m] = todayJalali();
      return [y, m];
    }
  }, [value]);
  const [view, setView] = useState<{ y: number; m: number }>({ y: ty, m: tm });

  const len = jMonthLength(view.y, view.m);
  const [gy, gm, gd] = toGregorian(view.y, view.m, 1);
  const offset = jalaliWeekDay(gy, gm, gd); // ۰ = شنبه
  const todayKey = todayKeyJ();

  const prev = () => setView((v) => (v.m === 1 ? { y: v.y - 1, m: 12 } : { y: v.y, m: v.m - 1 }));
  const next = () => setView((v) => (v.m === 12 ? { y: v.y + 1, m: 1 } : { y: v.y, m: v.m + 1 }));

  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: len }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 }} onPress={onClose}>
        <Pressable style={{ backgroundColor: theme.bg, borderRadius: 20, overflow: 'hidden', width: '100%', maxWidth: 420, alignSelf: 'center' }} onPress={() => {}}>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
            <T weight="800" size={15}>{title}</T>
            <Pressable onPress={onClose} hitSlop={12} style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={17} color={theme.subtext} />
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10 }}>
            <Pressable onPress={prev} hitSlop={10} style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
            </Pressable>
            <T weight="800" size={14}>{jMonths[view.m - 1]} {toFa(view.y)}</T>
            <Pressable onPress={next} hitSlop={10} style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-back" size={18} color={theme.subtext} />
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row-reverse', paddingHorizontal: 10 }}>
            {jWeekShort.map((d, i) => (
              <View key={i} style={{ width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 6 }}>
                <T size={11.5} weight="700" color={theme.muted}>{d}</T>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', paddingHorizontal: 10, paddingBottom: 8 }}>
            {cells.map((d, i) => {
              if (d === null) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 40 }} />;
              const key = jalaliKey(view.y, view.m, d);
              const isSel = key === value;
              const isToday = key === todayKey;
              return (
                <Pressable
                  key={key}
                  onPress={() => { onPick(key); onClose(); }}
                  style={{ width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View style={{
                    width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: isSel ? theme.primary : isToday ? theme.primarySoft : 'transparent',
                    borderWidth: isToday && !isSel ? 1 : 0, borderColor: theme.primary + '55',
                  }}>
                    <T size={13} weight={isSel || isToday ? '800' : '500'} color={isSel ? '#fff' : isToday ? theme.primary : theme.text}>{toFa(d)}</T>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingBottom: 12 }}>
            <Pressable onPress={() => { onPick(todayKeyJ()); onClose(); }} style={{ backgroundColor: theme.primarySoft, borderRadius: 11, paddingHorizontal: 14, paddingVertical: 8 }}>
              <T size={12} weight="700" color={theme.primary}>امروز</T>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
