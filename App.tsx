/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { View, Pressable, Platform, Animated, BackHandler, ActivityIndicator, Text } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Ionicons } from './lib/icons';

import { StoreProvider, useStore } from './lib/store';
import { NavProvider } from './lib/nav';
import { Skeleton } from './components/motion';
import { initReduceMotion, useReduceMotion } from './lib/motionPref';
import { parseHash, toHash } from './lib/router';
import { APP_FONTS } from './lib/fontMap';
import { SnackbarProvider } from './components/kit/snackbar';
import { ContactSheetProvider } from './components/ContactSheet';
import { GlobalSearch, SearchTarget } from './components/GlobalSearch';
import { Onboarding } from './components/Onboarding';
import { TOUR_STORAGE_KEY, GUIDES, TOUR_SECTIONS, TOUR_STEPS, type TourSectionId } from './lib/tour';
import { useTourTarget } from './components/tour/registry';
import { loadJSON, saveJSONStrict } from './lib/storage';
import { toFa, todayKeyJ } from './lib/persian';
import { loadDailyConfig, syncDailyMessages } from './lib/dailyMessages';
import { Drawer } from './components/Drawer';
import { T, useLayout, Sheet, Button } from './components/ui';
import { Dashboard } from './screens/Dashboard';
import { Attendance } from './screens/Attendance';
import { GlassBackdrop, GlassSurface } from './components/kit/glass';
import { Education } from './screens/Education';
import { Finance } from './screens/Finance';
import { Schedule } from './screens/Schedule';
import { Planner } from './screens/Planner';
import { Calendar } from './screens/Calendar';
import { FadeSlide, PressableScale, useHaptics } from './components/motion';
import { InstallBanner } from './components/InstallBanner';
import { Splash } from './components/Splash';
import { AlarmWatcher } from './components/AlarmWatcher';
import { UpdateNotice } from './components/UpdateNotice';
import { ErrorBoundary } from './components/ErrorBoundary';
import { describeStorageError } from './lib/storage';


/**
 * صفحه‌های «جزئیات» به‌صورت تنبل بارگذاری می‌شوند (کد‌شکنی مسیر).
 * چرا؟ باندل اولیهٔ وب ۲٫۶ مگابایت بود و بیشترش مربوط به صفحه‌هایی است که
 * کاربر در همان دقیقهٔ اول نمی‌بیند. تب‌های اصلی ایستا می‌مانند تا اولین
 * نمایش معطل نشود؛ بعد از اولین رنگ‌آمیزی، بقیه در پس‌زمینه گرم می‌شوند.
 * در نسخهٔ بومی، Metro همه را در باندل می‌آورد و این تقسیم بی‌اثر است.
 */
const lazyScreen = (name: string, loader: () => Promise<any>) =>
  React.lazy(async () => {
    const mod = await loader();
    return { default: mod[name] as React.ComponentType<any> };
  });

const Exams = lazyScreen('Exams', () => import('./screens/Exams'));
const Meetings = lazyScreen('Meetings', () => import('./screens/Meetings'));
const Visits = lazyScreen('Visits', () => import('./screens/Visits'));
const FollowUp = lazyScreen('FollowUp', () => import('./screens/FollowUp'));
const Councils = lazyScreen('Councils', () => import('./screens/Councils'));
const CouncilDetail = lazyScreen('CouncilDetail', () => import('./screens/CouncilDetail'));
const ClassVisitScreen = lazyScreen('ClassVisitScreen', () => import('./screens/ClassVisit'));
const Sida = lazyScreen('Sida', () => import('./screens/Sida'));
const Sms = lazyScreen('Sms', () => import('./screens/Sms'));
const Links = lazyScreen('Links', () => import('./screens/Links'));
const People = lazyScreen('People', () => import('./screens/People'));
const Documents = lazyScreen('Documents', () => import('./screens/Documents'));
const Checklist = lazyScreen('Checklist', () => import('./screens/Checklist'));
const Settings = lazyScreen('Settings', () => import('./screens/Settings'));
const Activity = lazyScreen('Activity', () => import('./screens/Activity'));
const About = lazyScreen('About', () => import('./screens/About'));
const WeeklyReport = lazyScreen('WeeklyReport', () => import('./screens/WeeklyReport'));
const More = lazyScreen('More', () => import('./screens/More'));

/** پیش‌بارگذاری تنبل: بعد از اولین رنگ‌آمیزی، صفحه‌های پرکاربرد گرم می‌شوند */
function warmChunksLater() {
  const warm = () => {
    void import('./screens/People');
    void import('./screens/Settings');
    void import('./screens/Exams');
    void import('./screens/WeeklyReport');
  };
  const w: any = typeof window !== 'undefined' ? window : null;
  if (w?.requestIdleCallback) w.requestIdleCallback(warm, { timeout: 4000 });
  else setTimeout(warm, 2500);
}

const TABS = [
  { label: 'داشبورد', icon: 'grid', iconOff: 'grid-outline' },
  { label: 'امور آموزشی', icon: 'school', iconOff: 'school-outline' },
  { label: 'برنامه ریزی', icon: 'calendar-number', iconOff: 'calendar-number-outline' },
  { label: 'امور مالی', icon: 'wallet', iconOff: 'wallet-outline' },
  { label: 'تقویم', icon: 'calendar', iconOff: 'calendar-outline' },
];

type StackEntry = { name: string; params?: any };

/** دکمهٔ تب پایین — هر تب هدف نورافکن آموزش بخشی خودش را دارد (tab-0 … tab-4) */
function TabItem({ index, item, active, theme, onPress, haptics, badge }: { index: number; item: (typeof TABS)[number]; active: boolean; theme: any; onPress: () => void; haptics: (k: any) => void; /** نشان قرمز «کاری روی زمین مانده» */ badge?: boolean }) {
  const targetRef = useTourTarget(`tab-${index}`);
  return (
    <Pressable
      ref={targetRef as any}
      onPress={onPress}
      accessibilityLabel={item.label}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 5 }}
    >
      <Animated.View
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          gap: 3,
          paddingHorizontal: 10,
          paddingVertical: 5,
          borderRadius: 16,
          backgroundColor: active ? theme.primarySoft : 'transparent',
          transform: [{ scale: active ? 1.02 : 1 }],
        }}
      >
        <View>
          <Ionicons name={(active ? item.icon : item.iconOff) as any} size={21} color={active ? theme.primary : theme.muted} />
          {badge && (
            <View
              style={{
                position: 'absolute', top: -2, left: -3, width: 8, height: 8, borderRadius: 4,
                backgroundColor: theme.danger, borderWidth: 1.5, borderColor: theme.dark ? theme.card : '#FFFFFF',
              }}
            />
          )}
        </View>
        <T size={11.5} weight={active ? '800' : '500'} color={active ? theme.primary : theme.muted} numberOfLines={1}>{item.label}</T>
      </Animated.View>
    </Pressable>
  );
}

function Shell() {
  const { theme, ready, saveError, clearSaveError } = useStore();
  const insets = useSafeAreaInsets();
  const { barWidth, isDesktop } = useLayout();
  const isWeb = Platform.OS === 'web';
  // نشانی صفحه (hash) در وب: بازخوانی صفحه همان صفحه را باز می‌کند و
  // دکمهٔ بازگشت مرورگر داخل برنامه حرکت می‌کند — بدون افزودن روتر.
  const initialRoute = (() => {
    if (!isWeb || typeof window === 'undefined') return null;
    try {
      return parseHash(window.location.hash);
    } catch {
      return null;
    }
  })();
  const [tab, setTab] = useState(initialRoute?.tab ?? 0);
  const [stack, setStack] = useState<StackEntry[]>((initialRoute?.stack as StackEntry[]) ?? []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [guideId, setGuideId] = useState<TourSectionId | 'intro'>('intro');
  const [helpOpen, setHelpOpen] = useState(false);
  const [askSample, setAskSample] = useState(false);
  const tabbarRef = useTourTarget('tabbar');
  const { clearSampleData, data: storeData } = useStore();

  // پیام‌های روزانه (شنبه–چهارشنبه ۸:۰۰، جمعه–سه‌شنبه ۱۸:۰۰، پنجشنبه گزارش هفته)
  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    void (async () => {
      const cfg = await loadDailyConfig();
      if (!alive) return;
      await syncDailyMessages(cfg);
    })();
    return () => { alive = false; };
  }, [ready]);

  // نشان تب «امور آموزشی»: تا وقتی حضور امروز ثبت نشده، قرمز می‌ماند
  const todayAttendanceDone = useMemo(() => {
    const key = todayKeyJ();
    const day = (storeData as any)?.attendance?.[key];
    return !!day && Object.keys(day).length > 0;
  }, [storeData]);
  const haptics = useHaptics();

  // گرم‌کردن تنبل صفحه‌های پرکاربرد بعد از اولین رنگ‌آمیزی (وب)
  useEffect(() => { if (isWeb) warmChunksLater(); }, [isWeb]);

  // نوشتن نشانی با هر حرکت (push) و شنیدن دکمهٔ بازگشت مرورگر (popstate)
  const firstRoute = useRef(true);
  useEffect(() => {
    if (!isWeb || typeof window === 'undefined') return;
    const hash = toHash({ tab, stack });
    if (window.location.hash === hash) return;
    try {
      if (firstRoute.current) window.history.replaceState({ hash }, '', hash);
      else window.history.pushState({ hash }, '', hash);
    } catch {
      // محیط بدون history (وب‌ویو محدود) — بی‌صدا رد شود
    }
    firstRoute.current = false;
  }, [isWeb, tab, stack]);

  useEffect(() => {
    if (!isWeb || typeof window === 'undefined') return;
    const onPop = () => {
      const r = parseHash(window.location.hash);
      firstRoute.current = false;
      if (!r) return;
      setTab(r.tab);
      setStack(r.stack as StackEntry[]);
      setMenuOpen(false);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, [isWeb]);

  const navigate = useCallback((name: string, params?: any) => setStack((s) => [...s, { name, params }]), []);
  const goBack = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const goTab = useCallback((i: number) => { setStack([]); setTab(i); }, []);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  // میان‌بر فرمان‌پالت در دسکتاپ: Ctrl/⌘ + K
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // راهنمای تصویری: در اولین اجرا خودکار باز می‌شود (یک‌بار در هر نصب)
  useEffect(() => {
    let alive = true;
    loadJSON<{ done?: boolean }>(TOUR_STORAGE_KEY, {}).then((v) => {
      if (alive && !v?.done) { setGuideId('intro'); setTourOpen(true); }
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const closeTour = useCallback(({ permanent, finished, remember }: { permanent: boolean; finished: boolean; remember?: boolean }) => {
    const wasIntro = guideId === 'intro';
    setTourOpen(false);
    if (guideId === 'menu') setMenuOpen(false);
    // «بستن» هم به‌معنای «دیدم» است: آموزش در هر اجرا دوباره باز نمی‌شود؛
    // از «تنظیمات ← راهنمای تصویری برنامه» هر وقت خواست دوباره اجرا می‌شود.
    if (permanent || finished || remember) void saveJSONStrict(TOUR_STORAGE_KEY, { done: true, at: Date.now() });
    // پیشنهاد حذف دادهٔ نمونه فقط پس از آموزش کامل (نه آموزش‌های بخشی)
    if (wasIntro) setAskSample(true);
  }, [guideId]);

  /** شروع یک مجموعهٔ آموزش: کامل (intro) یا آموزش یک بخش */
  const startGuide = useCallback((id: TourSectionId | 'intro') => {
    setHelpOpen(false);
    setGuideId(id);
    // کمی تأخیر تا شیت راهنما بسته شود و اندازه‌گیری هدف‌ها درست انجام شود
    setTimeout(() => setTourOpen(true), 260);
  }, []);

  // درخواست انتخاب سگمنت داخل «امور آموزشی» از سوی راهنما (گام‌های edu-*)
  const [eduSegReq, setEduSegReq] = useState<{ key: string; n: number } | undefined>(undefined);

  const tourNavigate = useCallback((nav?: { tab?: number; screen?: string; params?: any; menu?: boolean; seg?: string }) => {
    if (!nav) { setMenuOpen(false); return; }
    if (nav.menu != null) setMenuOpen(!!nav.menu);
    else setMenuOpen(false);
    if (nav.seg) setEduSegReq((prev) => ({ key: nav.seg as string, n: (prev?.n ?? 0) + 1 }));
    if (nav.tab != null) { setStack([]); setTab(nav.tab); return; }
    if (nav.screen) setStack([{ name: nav.screen, params: nav.params }]);
  }, []);

  const onSearchPick = useCallback((t: SearchTarget) => {
    setMenuOpen(false);
    if (t.tab != null) { setStack([]); setTab(t.tab); return; }
    if (t.screen) setStack([{ name: t.screen, params: t.params }]);
  }, []);
  const navFromMenu = useCallback((name: string, params?: Record<string, unknown>) => { setStack([{ name, params }]); }, []);

  // دکمهٔ بازگشت سخت‌افزاری اندروید: از صفحهٔ باز، به صفحهٔ قبل برگردد (نه بستن برنامه)
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menuOpen) { setMenuOpen(false); return true; }
      if (stack.length > 0) { setStack((st) => st.slice(0, -1)); return true; }
      return false;
    });
    return () => sub.remove();
  }, [menuOpen, stack.length]);

  if (!ready) {
    // به‌جای صفحهٔ خالی، «اسکلت محتوای ملایم» همان چیزی است که کاربر می‌بیند
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
        <Image source={require('./assets/icon.png')} style={{ width: 96, height: 96, borderRadius: 24 }} contentFit="cover" />
        <T weight="800" size={20} style={{ marginTop: 12 }}>مدیریار</T>
        <View style={{ width: '100%', maxWidth: 420, marginTop: 26, gap: 12 }}>
          <Skeleton height={86} radius={18} />
          <View style={{ flexDirection: 'row-reverse', gap: 12 }}>
            <Skeleton width="48%" height={64} radius={18} />
            <Skeleton width="48%" height={64} radius={18} />
          </View>
          <Skeleton height={54} radius={18} />
        </View>
      </View>
    );
  }

  const top = stack[stack.length - 1];
  const renderDetail = () => {
    switch (top.name) {
      case 'Exams': return <Exams onBack={goBack} />;
      case 'Schedule': return <Schedule onBack={goBack} />;
      case 'Meetings': return <Meetings onBack={goBack} />;
      case 'Visits': return <Visits onBack={goBack} />;
      case 'FollowUp': return <FollowUp onBack={goBack} />;
      case 'Councils': return <Councils onBack={goBack} open={(id: string) => navigate('CouncilDetail', { id })} />;
      case 'CouncilDetail': return <CouncilDetail councilId={top.params.id} onBack={goBack} />;
      case 'ClassVisit': return <ClassVisitScreen onBack={goBack} />;
      case 'Sida': return <Sida onBack={goBack} />;
      case 'Sms': return <Sms onBack={goBack} />;
      case 'Links': return <Links onBack={goBack} />;
      case 'People': return <People onBack={goBack} navigate={navigate} initialTab={top.params?.tab} initialClassId={top.params?.classId} focusStudentId={top.params?.studentId} />;
      case 'Documents': return <Documents onBack={goBack} />;
      case 'Checklist': return <Checklist checklistId={top.params.id} onBack={goBack} />;
      case 'Settings': return <Settings onBack={goBack} onStartTour={() => startGuide('intro')} initialSection={top.params?.section === 'appearance' ? 'appearance' : undefined} />;
      case 'About': return <About onBack={goBack} />;
      case 'Activity': return <Activity onBack={goBack} />;
      case 'More': return <More navigate={navigate} />;
      case 'WeeklyReport': return <WeeklyReport onBack={goBack} />;
      default: return null;
    }
  };

  const renderTab = () => {
    switch (tab) {
      case 0: return <Dashboard navigate={navigate} goTab={goTab} onSearch={() => setSearchOpen(true)} onHelp={() => setHelpOpen(true)} />;
      case 1: return <Education navigate={navigate} onHelp={() => startGuide('education')} segmentRequest={eduSegReq} />;
      case 2: return <Planner onHelp={() => startGuide('planner')} />;
      case 3: return <Finance onHelp={() => startGuide('finance')} />;
      case 4: return <Calendar onHelp={() => startGuide('calendar')} />;
      default: return null;
    }
  };

  return (
    <SnackbarProvider>
    <ContactSheetProvider>
    <NavProvider value={{ openMenu, navigate, goTab }}>
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        {/* هاله‌های نرم پشت محتوا — بدون این‌ها «شیشه» روی زمینهٔ تخت دیده نمی‌شود */}
        <GlassBackdrop theme={theme} />
        <StatusBar style="light" />
        <FadeSlide trigger={stack.length > 0 ? `d${stack.length}:${stack[stack.length - 1].name}` : `t${tab}`} style={{ flex: 1 }}>
          {stack.length > 0 ? (
            <React.Suspense fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" color={theme.primary} /></View>}>
              {renderDetail()}
            </React.Suspense>
          ) : renderTab()}
        </FadeSlide>
        {stack.length === 0 && (
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: (insets.bottom || 8) + 2, alignItems: 'center', pointerEvents: 'box-none' }}>
          <GlassSurface theme={theme} tone="chrome" radius={24}
            ref={tabbarRef as any}
            style={{
              width: barWidth,
              flexDirection: 'row-reverse',
              paddingVertical: 7,
              paddingHorizontal: 6,
              shadowColor: theme.shadow,
              shadowOpacity: theme.dark ? 0.5 : 0.12,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 10 },
              elevation: 12,
            }}
          >
            {TABS.map((t, i) => (
              <TabItem
                key={i}
                index={i}
                item={t}
                active={tab === i}
                theme={theme}
                haptics={haptics}
                badge={i === 1 && !todayAttendanceDone}
                onPress={() => { haptics('light'); goTab(i); }}
              />
            ))}
          </GlassSurface>
          </View>
        )}
        {!!saveError && (
          <View style={{ position: 'absolute', left: 12, right: 12, top: (insets.top || 8) + 6 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="هشدار ذخیره‌سازی"
              onPress={() => { navigate('Settings'); clearSaveError(); }}
              style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: theme.danger, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}
            >
              <Ionicons name="warning-outline" size={18} color="#fff" />
              <T size={12} weight="700" color="#fff" style={{ flex: 1, lineHeight: 19 }} numberOfLines={3}>
                {describeStorageError(saveError)}
              </T>
              <Ionicons name="close" size={16} color="#fff" onPress={clearSaveError as any} />
            </Pressable>
          </View>
        )}
        <AlarmWatcher />
        <UpdateNotice />
        <InstallBanner bottomOffset={stack.length === 0 ? 62 : 12} />
        <Drawer visible={menuOpen} onClose={() => setMenuOpen(false)} onTab={goTab} onScreen={navFromMenu} />
        <GlobalSearch visible={searchOpen} onClose={() => setSearchOpen(false)} onOpen={onSearchPick} />
        <Onboarding
          visible={tourOpen}
          steps={GUIDES[guideId]}
          label={guideId === 'intro' ? undefined : 'آموزش بخش'}
          onNavigate={tourNavigate}
          onClose={closeTour}
        />
        <Sheet visible={helpOpen} onClose={() => setHelpOpen(false)} title="آموزش کدام قسمت رو می‌خوای؟">
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Ionicons name="help-circle-outline" size={18} color={theme.primary} />
            <T size={11.5} color={theme.subtext} style={{ flex: 1, lineHeight: 19 }}>
              یکی را انتخاب کن؛ همان بخش باز می‌شود و آموزش تصویری گام‌به‌گام (با نورافکن، بعدی و قبلی) اجرا می‌شود.
            </T>
          </View>
          {TOUR_SECTIONS.map((sec) => (
            <Pressable
              key={sec.id}
              onPress={() => startGuide(sec.id)}
              accessibilityRole="button"
              accessibilityLabel={`آموزش ${sec.title}`}
              style={({ pressed }) => ({
                flexDirection: 'row-reverse',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: pressed ? theme.primary : theme.border,
                backgroundColor: pressed ? theme.primarySoft : theme.cardAlt,
                marginBottom: 8,
              })}
            >
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primary + '1A', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={sec.icon as any} size={20} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T size={13} weight="800">{sec.title}</T>
                <T size={10.5} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>{sec.sub}</T>
              </View>
              <Ionicons name="chevron-back" size={18} color={theme.muted} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => startGuide('intro')}
            accessibilityRole="button"
            accessibilityLabel="آموزش کامل از ابتدا"
            style={({ pressed }) => ({
              flexDirection: 'row-reverse',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 11,
              paddingHorizontal: 12,
              borderRadius: 14,
              backgroundColor: pressed ? theme.primary : theme.primary,
              marginTop: 4,
            })}
          >
            <Ionicons name="play-circle-outline" size={20} color="#fff" />
            <T size={13} weight="800" color="#fff" style={{ flex: 1 }}>آموزش کامل برنامه از ابتدا</T>
            <T size={10.5} color="#fff" style={{ opacity: 0.9 }}>{toFa(String(TOUR_STEPS.length))} گام</T>
          </Pressable>
        </Sheet>
        <Sheet visible={askSample} onClose={() => setAskSample(false)} title="داده‌های نمونه">
          <View style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10, backgroundColor: theme.primarySoft, borderRadius: 14, padding: 12, marginBottom: 12 }}>
            <Ionicons name="information-circle-outline" size={18} color={theme.primary} />
            <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
              داده‌های نمونه (کلاس «۷/الف»، دانش‌آموزان، جلسات و اسناد نمونه) می‌توانند با اطلاعات واقعی مدرسه قاطی شوند.
              پیشنهاد می‌شود یک‌بار پاک شوند؛ <T size={12} weight="800" color={theme.primary}>فقط همان داده‌های نمونه پاک می‌شود</T> و
              هر دانش‌آموز، پرسنل، جلسه یا کارنامه‌ای که خودت اضافه کرده‌ای می‌ماند. تنظیمات، آواتار، دسته‌های مالی، تقویم،
              چک‌لیست‌های راهنما و پنج شورا هم دست‌نخورده می‌مانند.
            </T>
          </View>
          <Button
            label="پاک کردن داده‌های نمونه"
            icon="trash-outline"
            variant="danger"
            onPress={() => { clearSampleData(); setAskSample(false); }}
            style={{ marginBottom: 8 }}
          />
          <Button label="بعداً" icon="time-outline" variant="soft" onPress={() => setAskSample(false)} />
          <T size={10.5} color={theme.muted} style={{ textAlign: 'center', marginTop: 10, lineHeight: 18 }}>
            پیش از پاک‌کردن می‌توانی از تنظیمات یک فایل پشتیبان بگیری ({toFa(storeData.classes.length)} کلاس فعلی).
          </T>
        </Sheet>
      </View>
    </NavProvider>
    </ContactSheetProvider>
    </SnackbarProvider>
  );
}

/** ترجیح «کاهش حرکت» پیش از اولین رندر خوانده می‌شود */
initReduceMotion();

// This gate never mounts the store until fonts are usable. Retrying cannot reset school records.
function Boot({ retry }: { retry: () => void }) {
  const reduce = useReduceMotion();
  const [slow, setSlow] = useState(false);
  // فونت‌های برنامه: در دستگاه از TTF، در وب از WOFF2 همان فونت کامل
  // (هیچ گلیفی حذف نشده؛ شکل حروف ک و ی دست‌نخورده است)
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    ...APP_FONTS,
  });
  useEffect(() => {
    if (fontsLoaded || fontError) return;
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [fontsLoaded, fontError]);
  const [splashGone, setSplashGone] = useState(false);
  useEffect(() => {
    if (!fontsLoaded) return;
    const t = setTimeout(() => setSplashGone(true), reduce ? 0 : 180);
    return () => clearTimeout(t);
  }, [fontsLoaded, reduce]);

  if (!fontsLoaded && (slow || fontError)) return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#15393B' }}>
      <Text accessibilityRole="header" style={{ fontWeight: 'bold', fontSize: 21, color: '#fff', textAlign: 'center' }}>آماده‌سازی مدیریار</Text>
      <Text accessibilityLiveRegion="polite" style={{ color: '#fff', fontSize: 16, lineHeight: 28, marginVertical: 16, textAlign: 'center', writingDirection: 'rtl' }}>
        {fontError ? 'قلم‌های رابط بارگیری نشدند.' : 'بارگیری قلم‌های رابط بیش از معمول طول کشیده است.'}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="تلاش دوباره" onPress={retry}
        style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: '#fff', borderRadius: 14 }}>
        <Text style={{ color: '#15393B', fontWeight: 'bold', fontSize: 16 }}>تلاش دوباره</Text>
      </Pressable>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: '#48797D' }}>
      {fontsLoaded ? (
        <View style={{ flex: 1 }}>
          <SafeAreaProvider>
            <StoreProvider>
              <ErrorBoundary>
                <Shell />
              </ErrorBoundary>
            </StoreProvider>
          </SafeAreaProvider>
        </View>
      ) : null}
      {!splashGone && <Splash fading={fontsLoaded} />}
    </View>
  );
}

export default function App() {
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    // A failed @font-face can remain cached for this document. Reload only the document, not storage or the SW cache.
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
    else setAttempt(i => i + 1);
  };
  return <Boot key={attempt} retry={retry} />;
}
