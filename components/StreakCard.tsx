/**
 * مدیریار — کارت «زنجیرهٔ ثبت روزانه»
 *
 * یک نگاه: چند روز پیاپی است که حضور ثبت می‌شود، امروز ثبت شده یا نه،
 * و هفت روز اخیر. اگر امروز ثبت نشده باشد، دکمهٔ اقدام مستقیم دارد.
 */
import React from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '../lib/icons';
import { inkOn } from '../lib/theme';
import { T, Card, Row, useTheme } from './ui';
import { toFa } from '../lib/persian';
import { StreakInfo, streakMessage } from '../lib/habit';

export function StreakCard({ info, onAttend }: { info: StreakInfo; onAttend: () => void }) {
  const theme = useTheme();
  const done = info.todayDone;
  const tone = done ? theme.success : theme.warning;

  return (
    <Card style={{ marginTop: 14, padding: 14, borderRadius: 22, borderColor: tone + '44' }}>
      <Row gap={12} style={{ alignItems: 'center' }}>
        <View
          style={{
            width: 46, height: 46, borderRadius: 15,
            backgroundColor: tone + '1F',
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Ionicons name={done ? 'flame' : 'flame-outline'} size={24} color={tone} />
        </View>

        <View style={{ flex: 1 }}>
          <Row gap={6} style={{ alignItems: 'center' }}>
            <T size={13} weight="800">زنجیرهٔ ثبت روزانه</T>
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, backgroundColor: tone + '1F' }}>
              <T size={11.5} weight="800" color={tone}>
                {toFa(info.current)} روز
              </T>
            </View>
          </Row>
          <T size={11.5} color={theme.subtext} style={{ marginTop: 4, lineHeight: 19 }}>
            {streakMessage(info)}
          </T>
        </View>

        <View style={{ alignItems: 'center' }}>
          <T size={11.5} color={theme.muted}>بهترین</T>
          <T size={13} weight="800" color={theme.subtext}>{toFa(info.best)}</T>
        </View>
      </Row>

      {/* هفت روز اخیر — از قدیم (راست) به امروز (چپ) */}
      <Row gap={6} style={{ marginTop: 12, alignItems: 'center' }}>
        {info.week.map((d) => (
          <View
            key={d.key}
            style={{
              flex: 1,
              height: 8,
              borderRadius: 4,
              backgroundColor: d.done ? tone : theme.border,
              opacity: d.isToday && !d.done ? 0.5 : 1,
            }}
          />
        ))}
        <T size={11.5} color={theme.muted} style={{ marginHorizontal: 4 }}>۷ روز</T>
      </Row>

      {!done && (
        <Pressable
          onPress={onAttend}
          accessibilityRole="button"
          accessibilityLabel="ثبت حضور امروز"
          style={({ pressed }) => ({
            marginTop: 12,
            flexDirection: 'row-reverse',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 12,
            minHeight: 44,
            borderRadius: 14,
            backgroundColor: pressed ? tone + 'DD' : tone,
          })}
        >
          <Ionicons name="checkmark-done-outline" size={17} color="#fff" />
          <T size={12.5} weight="800" color={inkOn(tone)}>امروز را ثبت کن — ۳۰ ثانیه</T>
        </Pressable>
      )}

      {done && info.total > 0 && (
        <Row gap={6} style={{ marginTop: 10, alignItems: 'center' }}>
          <Ionicons name="checkmark-circle" size={14} color={tone} />
          <T size={11.5} color={theme.muted} style={{ flex: 1 }}>
            {toFa(info.total)} روز ثبت‌شده از ابتدا — هر روز یک گام کوچک، پایان سال یک کارنامهٔ کامل.
          </T>
        </Row>
      )}
    </Card>
  );
}
