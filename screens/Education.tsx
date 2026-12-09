import React, { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from '../components/Header';
import { useTheme, useLayout } from '../components/ui';
import { Segmented } from '../components/Segmented';
import { FadeSlide } from '../components/motion';
import { Attendance } from './Attendance';
import { People } from './People';

type Seg = 'attendance' | 'students' | 'teachers';

/** «آموزش» — سه صفحهٔ حضور و غیاب، دانش‌آموزان و پرسنل در یک جا */
export function Education({ navigate }: { navigate: (s: string, p?: any) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth } = useLayout();
  const [seg, setSeg] = useState<Seg>('attendance');

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="آموزش" subtitle="حضور و غیاب، دانش‌آموزان و پرسنل" />
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 2, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Segmented
          value={seg}
          onChange={(k) => setSeg(k as Seg)}
          items={[
            { key: 'attendance', label: 'حضور و غیاب', icon: 'checkbox-outline' },
            { key: 'students', label: 'دانش‌آموزان', icon: 'people-outline' },
            { key: 'teachers', label: 'پرسنل', icon: 'id-card-outline' },
          ]}
        />
      </View>

      <FadeSlide trigger={seg} style={{ flex: 1 }} offset={10}>
        {seg === 'attendance' ? (
          <Attendance embedded />
        ) : (
          <People embedded initialTab={seg === 'students' ? 'students' : 'teachers'} navigate={navigate} />
        )}
      </FadeSlide>
    </View>
  );
}
