import React, { useEffect, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons } from '../lib/icons';
import { useTourTarget } from './tour/registry';
import { T, Row, useTheme } from './ui';
import { heroHueFor } from '../lib/heroArt';
import { HERO_IMAGES } from './heroArtImages';
import { primaryGradient } from '../lib/theme';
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
        <T size={15} weight="800" color="#fff"><CountUp value={value} size={15} weight="800" color="#fff" /></T>
      </Row>
      <T size={11.5} color="rgba(255,255,255,0.75)" numberOfLines={1}>{label}</T>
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
  const label = `حاضر ${a.present}، تأخیر ${a.late}، غایب ${a.absent} از ${a.total}`;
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
      <LinearGradient
        colors={primaryGradient(theme)}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ borderRadius: 28, padding: 20, overflow: 'hidden' }}
      >
        {/* decorative glows */}
        <View style={{ position: 'absolute', top: -55, left: -45, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.10)' }} />
        <View style={{ position: 'absolute', bottom: -70, right: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.07)' }} />

        <Row style={{ alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Row gap={6} style={{ alignItems: 'center', alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 30, paddingHorizontal: 10, paddingVertical: 5 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#B9F6CA' }} />
              <T size={11.5} weight="700" color="#fff">مدیریار؛ دستیار مدیر مدرسه</T>
            </Row>

            <T size={15} weight="700" color="rgba(255,255,255,0.9)" style={{ marginTop: 12 }}>
              {greet}، {manager}
            </T>
            <T size={23} weight="800" color="#fff" numberOfLines={1} style={{ marginTop: 2, lineHeight: 34 }}>
              {school}
            </T>
            <Row gap={5} style={{ alignItems: 'center', marginTop: 8 }}>
              <Ionicons name="calendar-outline" size={13} color="rgba(255,255,255,0.85)" />
              <T size={12} color="rgba(255,255,255,0.85)">{weekday}، {dateLabel}</T>
            </Row>
          </View>

          <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }] }}>
            <Image
              source={HERO_IMAGES[theme.dark ? 'dark' : 'light'][heroHueFor(theme)] as any}
              style={{ width: 122, height: 122, borderRadius: 22 }}
              contentFit="cover"
              transition={400}
            />
          </Animated.View>
        </Row>

        {/* کادر شیشه‌ای «نگاه کلی» */}
        <View
          ref={statsTarget}
          style={{
            marginTop: 16,
            backgroundColor: 'rgba(255,255,255,0.14)',
            borderRadius: 16,
            paddingVertical: 10,
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.16)',
          }}
        >
          <Row gap={6} style={{ alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8 }}>
            <Ionicons name="speedometer-outline" size={13} color="rgba(255,255,255,0.9)" />
            <T size={11.5} weight="800" color="#fff">نگاه کلی</T>
            <View style={{ flex: 1 }} />
            <T size={11.5} color="rgba(255,255,255,0.75)">آمار مدرسه</T>
          </Row>
          <Row gap={0}>
            <Chip icon="id-card-outline" label="پرسنل" value={teachers} />
            <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.18)' }} />
            <Chip icon="school-outline" label="دانش‌آموز" value={students} />
            <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.18)' }} />
            <Chip icon="grid-outline" label="کلاس" value={classes} />
          </Row>
        </View>

        <PressableScale
          onPress={() => { haptics('medium'); onAttend(); }}
          style={{ marginTop: 14 }}
          scaleTo={0.975}
          innerRef={attendanceTarget}
        >
          <Row
            style={{
              justifyContent: 'space-between',
              backgroundColor: theme.dark ? theme.card : '#fff',
              borderRadius: 16,
              paddingHorizontal: 18,
              paddingVertical: 14,
              flexDirection: 'column',
              alignItems: 'stretch',
            }}
          >
            <Row gap={8} style={{ alignItems: 'center' }}>
              <Ionicons name="checkmark-done-circle" size={20} color={theme.primary} />
              <T size={14} weight="800" color={theme.primary}>ثبت حضور امروز</T>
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
                <T size={11.5} weight="500" color={theme.muted}>
                  {attendance.present + attendance.late + attendance.absent === 0
                    ? 'هنوز چیزی ثبت نشده — با اولین کلاس شروع کنید'
                    : `${toFa(attendance.percent)}٪ حضور — ${toFa(attendance.present)} حاضر · ${toFa(attendance.late)} تأخیر · ${toFa(attendance.absent)} غایب از ${toFa(attendance.total)}`}
                </T>
              </Row>
            )}
          </Row>
        </PressableScale>
      </LinearGradient>
    </Animated.View>
  );
}
