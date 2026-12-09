/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useState, useCallback } from 'react';
import { View, Pressable, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';

import { StoreProvider, useStore } from './lib/store';
import { NavProvider } from './lib/nav';
import { Drawer } from './components/Drawer';
import { T } from './components/ui';
import { Dashboard } from './screens/Dashboard';
import { Attendance } from './screens/Attendance';
import { Schedule } from './screens/Schedule';
import { Calendar } from './screens/Calendar';
import { More } from './screens/More';
import { Exams } from './screens/Exams';
import { Meetings } from './screens/Meetings';
import { Visits } from './screens/Visits';
import { Councils } from './screens/Councils';
import { CouncilDetail } from './screens/CouncilDetail';
import { Sida } from './screens/Sida';
import { Sms } from './screens/Sms';
import { Links } from './screens/Links';
import { Settings } from './screens/Settings';
import { People } from './screens/People';
import { Documents } from './screens/Documents';
import { Checklist } from './screens/Checklist';

const TABS = [
  { label: 'داشبورد', icon: 'grid', iconOff: 'grid-outline' },
  { label: 'حضور و غیاب', icon: 'clipboard', iconOff: 'clipboard-outline' },
  { label: 'برنامه', icon: 'calendar-number', iconOff: 'calendar-number-outline' },
  { label: 'دانش‌آموزان', icon: 'school', iconOff: 'school-outline' },
  { label: 'تقویم', icon: 'calendar', iconOff: 'calendar-outline' },
];

type StackEntry = { name: string; params?: any };

function Shell() {
  const { theme, ready } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(0);
  const [stack, setStack] = useState<StackEntry[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = useCallback((name: string, params?: any) => setStack((s) => [...s, { name, params }]), []);
  const goBack = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const goTab = useCallback((i: number) => { setStack([]); setTab(i); }, []);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  const navFromMenu = useCallback((name: string) => { setStack([{ name }]); }, []);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="school" size={56} color={theme.primary} /><T weight="800" size={20} style={{ marginTop: 12 }}>مدیریار</T></View>;
  }

  const top = stack[stack.length - 1];
  const renderDetail = () => {
    switch (top.name) {
      case 'Exams': return <Exams onBack={goBack} />;
      case 'Meetings': return <Meetings onBack={goBack} />;
      case 'Visits': return <Visits onBack={goBack} />;
      case 'Councils': return <Councils onBack={goBack} open={(id) => navigate('CouncilDetail', { id })} />;
      case 'CouncilDetail': return <CouncilDetail councilId={top.params.id} onBack={goBack} />;
      case 'Sida': return <Sida onBack={goBack} />;
      case 'Sms': return <Sms onBack={goBack} />;
      case 'Links': return <Links onBack={goBack} />;
      case 'People': return <People onBack={goBack} navigate={navigate} />;
      case 'Documents': return <Documents onBack={goBack} />;
      case 'Checklist': return <Checklist checklistId={top.params.id} onBack={goBack} />;
      case 'Settings': return <Settings onBack={goBack} />;
      default: return null;
    }
  };

  const renderTab = () => {
    switch (tab) {
      case 0: return <Dashboard navigate={navigate} goTab={goTab} />;
      case 1: return <Attendance />;
      case 2: return <Schedule />;
      case 3: return <People navigate={navigate} />;
      case 4: return <Calendar />;
      default: return null;
    }
  };

  return (
    <NavProvider value={{ openMenu, navigate, goTab }}>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <StatusBar style="light" />
        <View style={{ flex: 1 }}>{stack.length > 0 ? renderDetail() : renderTab()}</View>
        {stack.length === 0 && (
          <View style={{ flexDirection: 'row-reverse', backgroundColor: theme.tabBar, borderTopWidth: 1, borderTopColor: theme.border, paddingBottom: insets.bottom || 10, paddingTop: 8, paddingHorizontal: 6 }}>
            {TABS.map((t, i) => {
              const active = tab === i;
              return (
                <Pressable key={i} onPress={() => goTab(i)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 4 }}>
                  <Ionicons name={(active ? t.icon : t.iconOff) as any} size={22} color={active ? theme.primary : theme.muted} />
                  <T size={10} weight={active ? '700' : '500'} color={active ? theme.primary : theme.muted} numberOfLines={1}>{t.label}</T>
                </Pressable>
              );
            })}
          </View>
        )}
        <Drawer visible={menuOpen} onClose={() => setMenuOpen(false)} onTab={goTab} onScreen={navFromMenu} />
      </View>
    </NavProvider>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({ ...Ionicons.font, BTitr: require('./assets/fonts/BTitr.ttf'), Lalezar: require('./assets/fonts/Lalezar.ttf') });
  if (!fontsLoaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StoreProvider>
          <Shell />
        </StoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
