import React, { useEffect, useRef } from 'react';
import { View, Pressable, Modal, ScrollView, StyleSheet, Animated, Platform, Easing } from 'react-native';
import { Image } from 'expo-image';
import { Stagger } from './motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { T, useTheme } from './ui';
import { useStore } from '../lib/store';
import { avatarSource } from '../lib/avatars';

export type DrawerAction = { kind: 'tab'; index: number } | { kind: 'screen'; name: string };
export type DrawerItem = { label: string; icon: string; action: DrawerAction };

const GROUPS: { title: string; items: DrawerItem[] }[] = [
  {
    title: 'منوی اصلی',
    items: [
      { label: 'داشبورد', icon: 'home-outline', action: { kind: 'tab', index: 0 } },
      { label: 'امور آموزشی', icon: 'school-outline', action: { kind: 'tab', index: 1 } },
      { label: 'برنامه کلاسی', icon: 'calendar-number-outline', action: { kind: 'tab', index: 2 } },
      { label: 'امور مالی', icon: 'wallet-outline', action: { kind: 'tab', index: 3 } },
      { label: 'تقویم رسمی', icon: 'calendar-outline', action: { kind: 'tab', index: 4 } },
    ],
  },
  {
    title: 'سایر امکانات',
    items: [
      { label: 'جلسات اولیا', icon: 'people-circle-outline', action: { kind: 'screen', name: 'Meetings' } },
      { label: 'برنامه امتحانی', icon: 'document-text-outline', action: { kind: 'screen', name: 'Exams' } },
      { label: 'بازدید کلاس', icon: 'eye-outline', action: { kind: 'screen', name: 'ClassVisit' } },
      { label: 'مراجعات', icon: 'walk-outline', action: { kind: 'screen', name: 'Visits' } },
      { label: 'شوراها', icon: 'albums-outline', action: { kind: 'screen', name: 'Councils' } },
      { label: 'پیامک', icon: 'chatbubbles-outline', action: { kind: 'screen', name: 'Sms' } },
      { label: 'پیوندها', icon: 'link-outline', action: { kind: 'screen', name: 'Links' } },
      { label: 'اسناد بالادستی', icon: 'library-outline', action: { kind: 'screen', name: 'Documents' } },
      { label: 'تنظیمات', icon: 'settings-outline', action: { kind: 'screen', name: 'Settings' } },
      { label: 'همهٔ امکانات (نمای شبکه‌ای)', icon: 'apps-outline', action: { kind: 'screen', name: 'More' } },
    ],
  },
];

export function Drawer({ visible, onClose, onTab, onScreen }: { visible: boolean; onClose: () => void; onTab: (i: number) => void; onScreen: (name: string) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) { slide.setValue(0); return; }
    Animated.spring(slide, {
      toValue: 1,
      useNativeDriver: Platform.OS !== 'web',
      speed: 16,
      bounciness: 4,
    }).start();
  }, [visible, slide]);

  const run = (a: DrawerAction) => {
    onClose();
    if (a.kind === 'tab') onTab(a.index); else onScreen(a.name);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: 'row-reverse' }}>
        <Animated.View
          style={{
            width: '80%',
            maxWidth: 340,
            backgroundColor: theme.bg,
            paddingTop: insets.top,
            transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [46, 0] }) }],
            opacity: slide,
          }}
        >
          <View style={{ backgroundColor: theme.primary, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 22, borderBottomLeftRadius: 24 }}>
            <T size={40} color="#fff" center style={{ fontFamily: 'Lalezar', marginTop: 8, marginBottom: 14, lineHeight: 52 }}>مدیریار</T>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
              <Image source={avatarSource(data.profile.avatarId as any, data.profile.gender)} style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)' }} contentFit="cover" transition={250} />
              <View style={{ flex: 1 }}>
                <T size={17} weight="800" color="#fff">{data.profile.manager}</T>
                <T size={13} color="rgba(255,255,255,0.85)" style={{ marginTop: 2 }}>{data.profile.school}</T>
              </View>
            </View>
          </View>
          <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 20 }}>
            {GROUPS.map((g) => (
              <View key={g.title} style={{ marginBottom: 10 }}>
                <T size={12} weight="800" color={theme.muted} style={{ marginBottom: 6, marginTop: 6, paddingHorizontal: 6 }}>{g.title}</T>
                {g.items.map((it, ii) => (
                  <Stagger key={it.label} index={ii} step={22} offset={10}>
                  <Pressable onPress={() => run(it.action)} style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 12, borderRadius: 14, backgroundColor: pressed ? theme.primarySoft : 'transparent' })}>
                    <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={it.icon as any} size={20} color={theme.primary} />
                    </View>
                    <T weight="600" size={15} style={{ flex: 1 }}>{it.label}</T>
                    <Ionicons name="chevron-back" size={18} color={theme.muted} />
                  </Pressable>
                  </Stagger>
                ))}
              </View>
            ))}
            <View style={{ alignItems: 'center', marginTop: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }}>
              <T size={11} color={theme.muted}>سازنده: مهدی همتی علمدارلو</T>
            </View>
          </ScrollView>
        </Animated.View>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={onClose} />
      </View>
    </Modal>
  );
}
