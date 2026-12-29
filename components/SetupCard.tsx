/**
 * مدیریار — کارت «راه‌اندازی مدرسه»
 *
 * یک نوار پیشرفت + قدم بعدی. تا ۱۰۰٪ نشود روی داشبورد می‌ماند،
 * بعد از آن تبدیل می‌شود به یک خط تأیید و دیگر شلوغ نمی‌کند.
 */
import React from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, Card, Row, useTheme } from './ui';
import { toFa } from '../lib/persian';
import { SetupProgress, setupMessage } from '../lib/setup';

export function SetupCard({ progress, onGo }: { progress: SetupProgress; onGo: (s: SetupProgress['steps'][number]) => void }) {
  const theme = useTheme();
  const done = progress.complete;
  const color = done ? theme.success : theme.primary;

  return (
    <Card style={{ marginTop: 12, padding: 14, borderRadius: 20, borderColor: color + '3A' }}>
      <Row gap={10} style={{ alignItems: 'center' }}>
        <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: color + '1A', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={done ? 'checkmark-done' : 'rocket-outline'} size={21} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Row gap={6} style={{ alignItems: 'center' }}>
            <T size={12.5} weight="800">راه‌اندازی مدرسه</T>
            <T size={11.5} weight="800" color={color}>{toFa(progress.percent)}٪</T>
          </Row>
          <T size={11.5} color={theme.subtext} numberOfLines={2} style={{ marginTop: 3, lineHeight: 18 }}>
            {setupMessage(progress)}
          </T>
        </View>
      </Row>

      <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.border, marginTop: 11, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(3, progress.percent)}%`, height: '100%', borderRadius: 3, backgroundColor: color }} />
      </View>

      {!done && progress.next && (
        <Pressable
          onPress={() => onGo(progress.next!)}
          accessibilityRole="button"
          accessibilityLabel={`تکمیل قدم: ${progress.next.title}`}
          style={({ pressed }) => ({
            marginTop: 11, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between',
            paddingVertical: 11, paddingHorizontal: 12, minHeight: 44, borderRadius: 13,
            backgroundColor: pressed ? color + '22' : theme.primarySoft,
          })}
        >
          <Row gap={7} style={{ alignItems: 'center', flex: 1 }}>
            <Ionicons name="arrow-back-circle-outline" size={17} color={color} />
            <T size={11.5} weight="700" color={color} numberOfLines={1} style={{ flex: 1 }}>
              {progress.next.title} — {toFa(progress.total - progress.done)} قدم مانده
            </T>
          </Row>
          <Ionicons name="chevron-back" size={16} color={color} />
        </Pressable>
      )}
    </Card>
  );
}
