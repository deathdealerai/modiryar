import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from '../components/Header';
import { useTheme, useLayout } from '../components/ui';
import { Segmented } from '../components/Segmented';
import { FadeSlide } from '../components/motion';
import { Attendance } from './Attendance';
import { People } from './People';
import { Exams } from './Exams';
import { Schedule } from './Schedule';
import { useTourTarget } from '../components/tour/registry';

type Seg = 'attendance' | 'students' | 'teachers' | 'schedule' | 'exams';

/** «امور آموزشی» — حضور و غیاب، دانش‌آموزان، پرسنل مدرسه، برنامه کلاسی و برنامه امتحانی در یک جا */
export function Education({ navigate, onHelp, segmentRequest }: { navigate: (s: string, p?: any) => void; onHelp?: () => void; /** راهنما می‌تواند سگمنت مقصد را خودش انتخاب کند */ segmentRequest?: { key: string; n: number } }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth } = useLayout();
  const [seg, setSeg] = useState<Seg>('attendance');
  const tSeg = useTourTarget('edu-seg');

  // اگر راهنما بخش مشخصی را می‌خواهد (مثلاً برنامهٔ امتحانی)، همان را باز کن
  useEffect(() => {
    if (segmentRequest) setSeg(segmentRequest.key as Seg);
  }, [segmentRequest]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="امور آموزشی" subtitle="حضور و غیاب، دانش‌آموزان، پرسنل مدرسه، برنامه کلاسی و برنامه امتحانی" help={onHelp} />
      <View ref={tSeg} collapsable={false} style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 2, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Segmented
          tourPrefix="edu"
          value={seg}
          onChange={(k) => setSeg(k as Seg)}
          items={[
            { key: 'attendance', label: 'حضور و غیاب', size: 11.5 },
            { key: 'students', label: 'دانش‌آموزان', size: 11.5 },
            { key: 'teachers', label: 'پرسنل مدرسه', size: 11.5 },
            { key: 'schedule', label: 'برنامه کلاسی', size: 11.5 },
            { key: 'exams', label: 'برنامه امتحانی', size: 11.5 },
          ]}
        />
      </View>

      <FadeSlide trigger={seg} style={{ flex: 1 }} offset={10}>
        {seg === 'attendance' ? (
          <Attendance embedded />
        ) : seg === 'schedule' ? (
          <Schedule embedded />
        ) : seg === 'exams' ? (
          <Exams embedded />
        ) : (
          <People embedded initialTab={seg === 'students' ? 'students' : 'teachers'} navigate={navigate} />
        )}
      </FadeSlide>
    </View>
  );
}
