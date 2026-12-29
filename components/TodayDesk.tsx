/**
 * مدیریار — «میز کار امروز»
 *
 * سه قدم کوچک که با هم «روزِ مدرسه» را می‌بندند: حضور، یک کار برنامه‌ریزی،
 * و یک چک‌لیست. حلقهٔ پیشرفت + پیام پایان، همان حس «کارِ امروز تمام شد»
 * که باعث می‌شود فردا هم برگردد.
 */
import React from 'react';
import { View, Pressable } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '../lib/icons';
import { T, Card, Row, useTheme } from './ui';
import { toFa } from '../lib/persian';

export type DeskStep = {
  id: string;
  title: string;
  hint: string;
  done: boolean;
  icon: string;
  onPress: () => void;
};

function Ring({ done, total, color, track, size = 52 }: { done: number; total: number; color: string; track: string; size?: number }) {
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = total ? Math.min(1, done / total) : 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c}`}
          strokeDashoffset={`${c * (1 - ratio)}`}
          strokeLinecap="round"
        />
      </Svg>
      <T size={12} weight="800" color={color}>{toFa(done)}/{toFa(total)}</T>
    </View>
  );
}

export function TodayDesk({ steps }: { steps: DeskStep[] }) {
  const theme = useTheme();
  const done = steps.filter((s) => s.done).length;
  const all = done === steps.length;
  const color = all ? theme.success : theme.primary;

  return (
    <Card style={{ marginTop: 12, padding: 14, borderRadius: 22 }}>
      <Row gap={12} style={{ alignItems: 'center' }}>
        <Ring done={done} total={steps.length} color={color} track={theme.border} />
        <View style={{ flex: 1 }}>
          <T size={13} weight="800">میز کار امروز</T>
          <T size={11.5} color={theme.subtext} style={{ marginTop: 3, lineHeight: 18 }}>
            {all ? 'کارِ امروز بسته شد ✓ — فردا هم همین‌جا' : `${toFa(steps.length - done)} قدم تا بسته شدن روزِ مدرسه`}
          </T>
        </View>
        {all && <Ionicons name="checkmark-circle" size={22} color={theme.success} />}
      </Row>

      <View style={{ marginTop: 10, gap: 7 }}>
        {steps.map((s) => (
          <Pressable
            key={s.id}
            onPress={s.onPress}
            accessibilityRole="button"
            accessibilityLabel={`${s.title}${s.done ? ' — انجام شد' : ''}`}
            style={({ pressed }) => ({
              flexDirection: 'row-reverse', alignItems: 'center', gap: 9,
              paddingVertical: 8, paddingHorizontal: 10, borderRadius: 13,
              backgroundColor: s.done ? theme.success + '12' : pressed ? theme.primarySoft : 'transparent',
              borderWidth: 1, borderColor: s.done ? theme.success + '33' : theme.border,
            })}
          >
            <Ionicons
              name={s.done ? 'checkmark-circle' : (s.icon as any)}
              size={18}
              color={s.done ? theme.success : theme.muted}
            />
            <View style={{ flex: 1 }}>
              <T size={11.5} weight={s.done ? '700' : '600'} color={s.done ? theme.subtext : theme.text} numberOfLines={1}>
                {s.title}
              </T>
              {!s.done && <T size={11.5} color={theme.muted} numberOfLines={1} style={{ marginTop: 1 }}>{s.hint}</T>}
            </View>
            {!s.done && <Ionicons name="chevron-back" size={15} color={theme.muted} />}
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
