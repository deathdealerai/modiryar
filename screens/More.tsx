import React from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from '../components/Header';
import { T, Card, IconCircle, useTheme, useLayout } from '../components/ui';

const ITEMS = [
  { key: 'ClassVisit', label: 'بازدید کلاس', desc: 'ارزیابی ده‌محوری کلاس و دبیر', icon: 'eye-outline', color: '#0E9F6E' },
  { key: 'Schedule', label: 'برنامه کلاسی', desc: 'زنگ‌های هفته، خروجی PDF و تصویر', icon: 'calendar-number-outline', color: '#7C3AED' },
  { key: 'People', label: 'دانش‌آموزان و پرسنل مدرسه', desc: 'دانش‌آموز، پرسنل، نقش و تماس', icon: 'school-outline', color: '#6C5CD0' },
  { key: 'Exams', label: 'برنامه امتحانی', desc: 'برنامه و زمان‌بندی آزمون‌ها', icon: 'document-text-outline', color: '#D97706' },
  { key: 'Meetings', label: 'جلسات با اولیا', desc: 'جلسات، یادداشت صوتی و مراجعات', icon: 'people-circle-outline', color: '#DC2626' },
  { key: 'Councils', label: 'شوراها', desc: 'پنج شورا و صورتجلسات', icon: 'albums-outline', color: '#2563EB' },
  { key: 'Sms', label: 'پیامک', desc: 'قالب‌های آماده', icon: 'chatbubbles-outline', color: '#0E7C86' },
  { key: 'Links', label: 'پیوندها', desc: 'دسترسی به سامانه‌ها', icon: 'link-outline', color: '#0891B2' },
  { key: 'Documents', label: 'اسناد بالادستی', desc: 'اسناد و آیین‌نامه‌های رسمی', icon: 'library-outline', color: '#B45309' },
  { key: 'WeeklyReport', label: 'گزارش هفتگی', desc: 'یک صفحه از کل هفته — متن، PDF و تصویر', icon: 'stats-chart-outline', color: '#4B3FA8' },
  { key: 'Settings', label: 'تنظیمات', desc: 'پیکربندی و درباره اپلیکیشن', icon: 'settings-outline', color: '#6B7280' },
];

export function More({ navigate }: { navigate: (s: string) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet, contentWidth } = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="بیشتر" subtitle="همه امکانات مدیر یار" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12 }}>
          {ITEMS.map((it) => (
            <Pressable key={it.key} accessibilityRole="button" accessibilityLabel={it.label} onPress={() => navigate(it.key)} style={({ pressed }) => ({ width: isTablet ? '31.5%' : '47%', flexGrow: 1, opacity: pressed ? 0.85 : 1 })}>
              <Card style={{ paddingVertical: 18 }}>
                <IconCircle name={it.icon} color={it.color} bg={it.color + '18'} size={24} />
                <T weight="700" size={15} style={{ marginTop: 10 }}>{it.label}</T>
                <T size={12} color={theme.muted} style={{ marginTop: 2 }}>{it.desc}</T>
              </Card>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
