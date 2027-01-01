import React, { useEffect, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import { GlassSurface } from './kit/glass';
import { Image } from 'expo-image';
import { Ionicons } from '../lib/icons';
import { useTourTarget } from './tour/registry';
import { T, Row, useTheme } from './ui';
import { heroHueFor } from '../lib/heroArt';
import { HERO_IMAGES } from './heroArtImages';
import { getReduceMotion } from '../lib/motionPref';
import { CountUp, PressableScale, useHaptics } from './motion';
import { toFa } from '../lib/persian';

const IS_WEB = Platform.OS === 'web';

function greetingForHour(h: number) {
  if (h >= 5 && h < 11) return 'صبح بخیر';
  if (h >= 11 && h < 15) return 'ظهر بخیر';
  if (h >= 15 && h < 19) return 'عصر بخیر';
  return 'شب بخیر';
}

function Chip({ icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Row gap={5} style={{ alignItems: 'center' }}>
        <Ionicons name={icon} size={14} color="rgba(255,255,255,0.85)" />
        <CountUp value={value} size={21} weight="800" color="#fff" />
      </Row>
      <T size={11.5} color="rgba(255,255,255,0.90)" numberOfLines={1}>{label}</T>
    </View>
  );
}

export type HeroAttendance = {
  present: number;
  late: number;
  absent: number;
  unmarked: number;
  total: number;
  percent: number;
};

/** یک نشانگر عددی رنگی (حاضر / تأخیر / غایب) */
function AttChip({ color, value, soft }: { color: string; value: number; soft: string }) {
  return (
    <Row gap={4} style={{ alignItems: 'center', backgroundColor: soft, borderRadius: 99, paddingHorizontal: 7, paddingVertical: 3 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <T size={11.5} weight="800" color={color}>{toFa(value)}</T>
    </Row>
  );
}

/** نوار نسبت‌دار حضور: سبز (حاضر) · زرد (تأخیر) · قرمز (غایب) · بنفش روشن (ثبت‌نشده) */
function PresenceBar({ a }: { a: HeroAttendance }) {
  const segs: { k: string; n: number; c: string }[] = [
    { k: 'present', n: a.present, c: '#16A34A' },
    { k: 'late', n: a.late, c: '#F2B01E' },
    { k: 'absent', n: a.absent, c: '#E5484D' },
    { k: 'unmarked', n: a.unmarked, c: '#D6EAEC' },
  ].filter((x) => x.n > 0);
  const label = `حاضر ${toFa(a.present)}، تأخیر ${toFa(a.late)}، غایب ${toFa(a.absent)} از ${toFa(a.total)}`;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={{ flexDirection: 'row-reverse', height: 9, borderRadius: 99, overflow: 'hidden', backgroundColor: '#E7F1F2', marginTop: 9 }}
    >
      {segs.map((x) => (
        <View key={x.k} style={{ flex: x.n, backgroundColor: x.c, marginLeft: 1.5 }} />
      ))}
    </View>
  );
}

export function Hero({
  school,
  manager,
  dateLabel,
  weekday,
  students,
  teachers,
  classes,
  attendance,
  onAttend,
}: {
  school: string;
  manager: string;
  dateLabel: string;
  weekday: string;
  students: number;
  teachers: number;
  classes: number;
  attendance?: HeroAttendance;
  onAttend: () => void;
}) {
  const theme = useTheme();
  const attendanceTarget = useTourTarget('attendance');
  const statsTarget = useTourTarget('stats');
  const haptics = useHaptics();
  const float = useRef(new Animated.Value(0)).current;
  const inAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (getReduceMotion()) { inAnim.setValue(1); float.setValue(0); return; }
    Animated.timing(inAnim, { toValue: 1, duration: 520, useNativeDriver: !IS_WEB }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2600, useNativeDriver: !IS_WEB }),
        Animated.timing(float, { toValue: 0, duration: 2600, useNativeDriver: !IS_WEB }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float, inAnim]);

  const hour = new Date().getHours();
  const greet = greetingForHour(hour);

  return (
    <Animated.View
      style={{
        marginTop: 16,
        opacity: inAnim,
        transform: [{ translateY: inAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
      }}
    >
      <GlassSurface theme={theme} raised radius={28} style={{ padding: 18 }}>
        <Row gap={14} style={{ alignItems: 'center' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Row gap={6}>
              <View style={{ width: 17, height: 3, borderRadius: 2, backgroundColor: theme.primary }} />
              <T size={11.5} weight="700" color={theme.subtext}>مدیریار · میز مدیریت</T>
            </Row>
            <T size={14} weight="600" color={theme.subtext} style={{ marginTop: 9 }}>
              {manager ? `${greet}، ${manager}` : greet}
            </T>
            <T size={23} weight="800" numberOfLines={2} style={{ marginTop: 1, lineHeight: 32 }}>
              {school || 'مدرسهٔ من'}
            </T>
            <Row gap={5} style={{ marginTop: 6 }}>
              <Ionicons name="calendar-outline" size={14} color={theme.subtext} />
              <T size={12} color={theme.subtext} style={{ flexShrink: 1 }}>{weekday}، {dateLabel}</T>
            </Row>
          </View>
          <Animated.View style={{ margin: 4, transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }}>
            <View pointerEvents="none" style={{ position: 'absolute', left: -1, top: 1, width: 103, height: 103, borderRadius: 20, backgroundColor: theme.accent + '35', borderWidth: 1, borderColor: theme.accent + '55', transform: [{ rotate: '-10deg' }] }} />
            <GlassSurface theme={theme} tone="inset" radius={20} style={{ padding: 3 }}>
              <Image loading="eager" priority="high" source={HERO_IMAGES[theme.dark ? 'dark' : 'light'][heroHueFor(theme)] as any}
                style={{ width: 96, height: 96, borderRadius: 17 }} contentFit="cover" transition={getReduceMotion() ? 0 : 180} />
            </GlassSurface>
          </Animated.View>
        </Row>

        <GlassSurface theme={theme} tone="ink" radius={17} ref={statsTarget}
          style={{ marginTop: 15, paddingVertical: 11 }}>
          <Row gap={6} style={{ alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8 }}>
            <Ionicons name="speedometer-outline" size={13} color="rgba(255,255,255,0.9)" />
            <T size={11.5} weight="800" color="#fff">نگاه کلی</T>
            <View style={{ flex: 1 }} />
            <T size={11.5} color="rgba(255,255,255,0.90)">آمار مدرسه</T>
          </Row>
          <Row gap={0}>
            <Chip icon="id-card-outline" label="پرسنل" value={teachers} />
            <View style={{ width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.20)' }} />
            <Chip icon="school-outline" label="دانش‌آموز" value={students} />
            <View style={{ width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.20)' }} />
            <Chip icon="grid-outline" label="کلاس" value={classes} />
          </Row>
        </GlassSurface>

        <PressableScale
          onPress={() => { haptics('medium'); onAttend(); }}
          style={{ marginTop: 10 }}
          scaleTo={0.975}
          innerRef={attendanceTarget}
        >
          <GlassSurface theme={theme} tone="inset" radius={16} style={{ paddingHorizontal: 14, paddingVertical: 12 }}>

            <Row gap={8} style={{ alignItems: 'center' }}>
              <Ionicons name="checkmark-done-circle" size={20} color={theme.primary} />
              <T size={14} weight="800" color={theme.text}>ثبت حضور امروز</T>
              <View style={{ flex: 1 }} />
              {attendance ? (
                attendance.present + attendance.late + attendance.absent === 0 ? (
                  <T size={11.5} weight="700" color={theme.muted}>ثبت نشده</T>
                ) : (
                  <Row gap={5} style={{ alignItems: 'center' }}>
                    <AttChip color="#0B7A4B" soft="#E8F7EE" value={attendance.present} />
                    <AttChip color="#8A5A00" soft="#FEF1CF" value={attendance.late} />
                    {attendance.absent > 0 && <AttChip color="#B4262A" soft="#FDECEC" value={attendance.absent} />}
                  </Row>
                )
              ) : (
                <T size={11.5} weight="700" color={theme.muted}>{toFa(classes)} کلاس</T>
              )}
            </Row>
            {attendance && <PresenceBar a={attendance} />}
            {attendance && attendance.total > 0 && (
              <Row gap={5} style={{ alignItems: 'center', marginTop: 7 }}>
                <Ionicons name="people-outline" size={11.5} color={theme.muted} />
                <T size={11.5} weight="500" color={theme.subtext} style={{ flex: 1 }}>
                  {attendance.present + attendance.late + attendance.absent === 0
                    ? 'هنوز چیزی ثبت نشده — با اولین کلاس شروع کنید'
                    : `${toFa(attendance.percent)}٪ حضور — ${toFa(attendance.present)} حاضر · ${toFa(attendance.late)} تأخیر · ${toFa(attendance.absent)} غایب از ${toFa(attendance.total)}`}
                </T>
              </Row>
            )}
          </GlassSurface>
        </PressableScale>
      </GlassSurface>
    </Animated.View>
  );
}
