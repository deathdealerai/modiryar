import React from 'react';
import { View, Text, TextStyle, ViewStyle, StyleProp, Pressable, StyleSheet, TextInput, ScrollView, Modal, useWindowDimensions, Animated, Platform, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Theme, R, SP, cardShadow, primaryGradient } from '../lib/theme';
import { useStore } from '../lib/store';

export function useTheme() { return useStore().theme; }

// Responsive helper
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 700;
  const isWide = width >= 1000;
  const isDesktop = width >= 1100;
  const contentWidth = Math.min(width, 820);
  // ستون محتوا وسط صفحه؛ دکمهٔ شناور و نوار پایین هم با همان ستون هم‌تراز می‌مانند
  const gutter = isTablet ? 24 : 16;
  const fabLeft = Math.max(20, (width - contentWidth) / 2 + 6);
  const barWidth = Math.min(width - 24, 620);
  const modalWidth = Math.min(width, 680);
  return { width, height, isTablet, isWide, isDesktop, contentWidth, gutter, fabLeft, barWidth, modalWidth, cols: isWide ? 3 : isTablet ? 2 : 1 };
}

/* ---------------------------------------------------------------------------
 * تایپوگرافی فارسی — دو نقش جدا:
 *   تیتر  → BTitr  (فونت نمایشی، برای عنوان‌ها و اعداد بزرگ)
 *   بدنه  → Vazirmatn (خوانا برای متن‌های بلند فارسی: صورت‌جلسه، پیامک، اسناد)
 *   لوگو  → Lalezar (فقط در Drawer)
 * خانوادهٔ فونت بر اساس اندازه/وزن انتخاب می‌شود تا هیچ صفحه‌ای نیاز به تغییر نداشته باشد.
 * ------------------------------------------------------------------------- */
export type FontFace = 'auto' | 'title' | 'body' | 'lalezar';

export function fontFamilyFor(size: number, weight: '400' | '500' | '600' | '700' | '800', face: FontFace = 'auto') {
  if (face === 'lalezar') return 'Lalezar';
  if (face === 'title') return 'BTitr';
  if (face === 'body') return weight === '400' ? 'Vazirmatn' : weight === '500' ? 'VazirmatnMedium' : 'VazirmatnBold';
  // auto: عنوان‌ها و اعداد بزرگ با BTitr، بقیه با Vazirmatn
  const isTitle = size >= 17 || weight === '800';
  if (isTitle) return 'BTitr';
  return weight === '400' ? 'Vazirmatn' : weight === '500' ? 'VazirmatnMedium' : 'VazirmatnBold';
}

export function T(props: { children: React.ReactNode; style?: StyleProp<TextStyle>; size?: number; weight?: '400' | '500' | '600' | '700' | '800'; color?: string; center?: boolean; numberOfLines?: number; face?: FontFace; selectable?: boolean }) {
  const theme = useTheme();
  const { children, style, size = 15, weight = '400', color, center, numberOfLines, face = 'auto', selectable } = props;
  const fontFamily = fontFamilyFor(size, weight, face);
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[
        {
          fontFamily,
          fontSize: size,
          // وزن واقعی از خود فایل فونت می‌آید؛ وزن مصنوعی خاموش می‌ماند تا فارسی خراب نشود
          fontWeight: 'normal',
          color: color ?? theme.text,
          textAlign: center ? 'center' : 'right',
          writingDirection: 'rtl',
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Card({ children, style, onPress, flat }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; flat?: boolean }) {
  const theme = useTheme();
  const inner = (
    <View
      style={[
        {
          backgroundColor: theme.card,
          borderRadius: R.lg,
          padding: SP.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.border,
        },
        flat ? null : cardShadow(theme),
        style,
      ]}
    >
      {children}
    </View>
  );
  if (onPress) return <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>{inner}</Pressable>;
  return inner;
}

/* ----- سرتیتر بخش‌ها: یکسان در کل برنامه ----- */
export function SectionHeader({ title, subtitle, actionLabel, onAction, icon, style }: { title: string; subtitle?: string; actionLabel?: string; onAction?: () => void; icon?: any; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[{ marginTop: SP.xl, marginBottom: SP.md }, style]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          {icon ? (
            <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={icon} size={14} color={theme.primary} />
            </View>
          ) : null}
          <T size={17} weight="800">{title}</T>
        </Row>
        {actionLabel ? (
          <Pressable onPress={onAction} hitSlop={10}>
            <Row gap={2}>
              <T size={12} weight="700" color={theme.primary}>{actionLabel}</T>
              <Ionicons name="chevron-back" size={14} color={theme.primary} />
            </Row>
          </Pressable>
        ) : null}
      </Row>
      {subtitle ? <T size={12} color={theme.muted} style={{ marginTop: 4, lineHeight: 20 }}>{subtitle}</T> : null}
    </View>
  );
}

/* ----- کارت آمار: یکسان برای داشبورد و بقیه ----- */
export function StatTile({ label, value, valueNode, icon, color, foot, footColor, style }: { label: string; value?: string; valueNode?: React.ReactNode; icon: any; color: string; foot?: string; footColor?: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[{ backgroundColor: theme.card, borderRadius: R.lg, padding: SP.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border }, cardShadow(theme), style]}>
      <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: color + '16', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <T size={13} color={theme.subtext} weight="600" style={{ marginTop: 12 }} numberOfLines={1}>{label}</T>
      <View style={{ marginTop: 2 }}>{valueNode ?? <T size={26} weight="800">{value}</T>}</View>
      {foot ? (
        <Row gap={5} style={{ marginTop: 8 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: footColor || color }} />
          <T size={11.5} color={theme.muted} numberOfLines={1} style={{ flex: 1 }}>{foot}</T>
        </Row>
      ) : null}
    </View>
  );
}

/* ----- ردیف لیست: یکسان در همهٔ فهرست‌ها ----- */
export function ListRow({ icon, iconColor, title, subtitle, right, onPress, style, badge }: { icon?: any; iconColor?: string; title: string; subtitle?: string; right?: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; badge?: React.ReactNode }) {
  const theme = useTheme();
  const c = iconColor || theme.primary;
  const body = (
    <Row gap={12} style={[{ backgroundColor: theme.card, borderRadius: R.md, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, paddingHorizontal: 12, paddingVertical: 11 }, style]}>
      {icon ? (
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c + '14', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={18} color={c} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Row gap={6}>
          <T size={13.5} weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>{title}</T>
          {badge}
        </Row>
        {subtitle ? <T size={12} color={theme.muted} numberOfLines={1}>{subtitle}</T> : null}
      </View>
      {right}
    </Row>
  );
  if (onPress) return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>{body}</Pressable>;
  return body;
}

/* ----- جستجو ----- */
export function SearchField({ value, onChangeText, placeholder = 'جستجو…', style }: { value: string; onChangeText: (t: string) => void; placeholder?: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <Row gap={8} style={[{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: R.md, paddingHorizontal: 12, height: 46 }, style]}>
      <Ionicons name="search" size={18} color={theme.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        style={{ flex: 1, fontFamily: 'VazirmatnMedium', fontSize: 14, color: theme.text, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 0 }}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={17} color={theme.muted} />
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Row({ children, style, gap = 10 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row-reverse', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function IconCircle({ name, color, bg, size = 20 }: { name: any; color: string; bg: string; size?: number }) {
  return (
    <View style={{ width: size + 22, height: size + 22, borderRadius: (size + 22) / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size} color={color} />
    </View>
  );
}

export function Pill({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <View style={{ backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
      <T size={12} weight="600" color={color}>{label}</T>
    </View>
  );
}

export function Button({ label, onPress, icon, variant = 'primary', style, disabled }: { label: string; onPress: () => void; icon?: any; variant?: 'primary' | 'ghost' | 'danger' | 'soft'; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const theme = useTheme();
  const scale = React.useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 5 }).start();
  const map: Record<string, { fg: string; bg?: string; border?: string }> = {
    primary: { fg: '#fff' },
    danger: { fg: '#fff', bg: theme.danger },
    soft: { fg: theme.primary, bg: theme.primarySoft },
    ghost: { fg: theme.primary, bg: 'transparent', border: theme.border },
  };
  const c = map[variant];
  const content = (
    <Row gap={8} style={{ alignItems: 'center', justifyContent: 'center' }}>
      {icon && <Ionicons name={icon} size={18} color={c.fg} />}
      <T weight="700" color={c.fg} size={15}>{label}</T>
    </Row>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      onPress={onPress}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.5 : 1 }}>
        {variant === 'primary' ? (
          <LinearGradient
            colors={primaryGradient(theme)}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ borderRadius: R.sm, paddingVertical: 14, paddingHorizontal: 18, shadowColor: theme.primary, shadowOpacity: 0.32, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}
          >
            {content}
          </LinearGradient>
        ) : (
          <View style={{ backgroundColor: c.bg, borderRadius: R.sm, paddingVertical: 14, paddingHorizontal: 18, borderWidth: c.border ? 1 : 0, borderColor: c.border }}>
            {content}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

export function Field({ label, value, onChangeText, placeholder, multiline, keyboardType, hint }: { label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: any; hint?: string }) {
  const theme = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{ gap: 7, marginBottom: 14 }}>
      <Row gap={5}>
        <T size={12.5} weight="600" color={focused ? theme.primary : theme.subtext}>{label}</T>
        {hint ? <T size={11.5} color={theme.muted}>({hint})</T> : null}
      </Row>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        multiline={multiline}
        keyboardType={keyboardType}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          fontFamily: 'VazirmatnMedium',
          backgroundColor: focused ? theme.card : theme.cardAlt,
          borderWidth: focused ? 1.5 : 1,
          borderColor: focused ? theme.primary : theme.border,
          borderRadius: R.sm,
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 12,
          color: theme.text,
          textAlign: 'right',
          writingDirection: 'rtl',
          fontSize: 15,
          minHeight: multiline ? 96 : 48,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

export function EmptyState({ icon, title, subtitle, action }: { icon: any; title: string; subtitle?: string; action?: React.ReactNode }) {
  const theme = useTheme();
  const float = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2200, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(float, { toValue: 0, duration: 2200, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float]);
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 54, gap: 12 }}>
      <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }}>
        <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: theme.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.border }}>
            <Ionicons name={icon} size={34} color={theme.primary} />
          </View>
        </View>
      </Animated.View>
      <T size={16} weight="700" center>{title}</T>
      {subtitle && <T size={13} color={theme.muted} center style={{ maxWidth: 270, lineHeight: 22 }}>{subtitle}</T>}
      {action ? <View style={{ marginTop: 6 }}>{action}</View> : null}
    </View>
  );
}

export function FAB({ onPress, icon = 'add', bottom = 24, label = 'افزودن' }: { onPress: () => void; icon?: any; bottom?: number; label?: string }) {
  const theme = useTheme();
  const { fabLeft } = useLayout();
  const scale = React.useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 30, bounciness: 8 }).start();
  const SIZE = 58;
  const RADIUS = 20;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        bottom,
        left: fabLeft,
        width: SIZE,
        height: SIZE,
        borderRadius: RADIUS,
        // گوشه‌ها باید رنگِ خودِ دکمه را داشته باشند تا هیچ لبهٔ روشن/سفیدی دور آیکون نماند
        backgroundColor: theme.dark ? theme.primaryDeep : theme.primary,
        shadowColor: theme.primary,
        shadowOpacity: theme.dark ? 0.5 : 0.28,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10,
        transform: [{ scale }],
      }}
    >
      <Pressable
        onPressIn={() => to(0.92)}
        onPressOut={() => to(1)}
        onPress={onPress}
        accessibilityLabel={label}
        style={{ width: SIZE, height: SIZE, borderRadius: RADIUS, overflow: 'hidden' }}
      >
        <LinearGradient
          colors={primaryGradient(theme)}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS, overflow: 'hidden' }}
        >
          <Ionicons name={icon} size={27} color="#fff" />
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
        enabled
      >
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable style={{ backgroundColor: theme.bg, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, maxHeight: '90%', paddingTop: 8, width: '100%', maxWidth: 680, alignSelf: 'center' }} onPress={() => {}}>
          <View style={{ alignItems: 'center', paddingVertical: 6 }}>
            <View style={{ width: 40, height: 4.5, borderRadius: 3, backgroundColor: theme.border }} />
          </View>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
            <T size={18} weight="800">{title}</T>
            <Pressable onPress={onClose} hitSlop={12} style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={18} color={theme.subtext} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ padding: 20, paddingBottom: 44 }}
          >
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SelectRow({ options, value, onChange }: { options: { label: string; value: string }[]; value: string; onChange: (v: string) => void }) {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ flexDirection: 'row-reverse', gap: 8 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: 12, backgroundColor: active ? theme.primary : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}>
            <T weight="600" size={14} color={active ? '#fff' : theme.subtext}>{o.label}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Dropdown({ options, value, onChange, placeholder, title }: { options: { label: string; value: string }[]; value: string; onChange: (v: string) => void; placeholder?: string; title?: string }) {
  const theme = useTheme();
  const [open, setOpen] = React.useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ marginBottom: 12 }}>
      <Pressable onPress={() => setOpen(true)} style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14 }}>
        <T weight="700" size={15} color={current ? theme.text : theme.muted}>{current ? current.label : (placeholder || 'انتخاب کنید')}</T>
        <Ionicons name="chevron-down" size={20} color={theme.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 }} onPress={() => setOpen(false)}>
          <Pressable style={{ backgroundColor: theme.bg, borderRadius: 20, maxHeight: '70%', overflow: 'hidden' }} onPress={() => {}}>
            <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: theme.border }}><T weight="800" size={16} center>{title || 'انتخاب سال تحصیلی'}</T></View>
            <ScrollView>
              {options.map((o) => {
                const active = o.value === value;
                return (
                  <Pressable key={o.value} onPress={() => { onChange(o.value); setOpen(false); }} style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14, backgroundColor: active ? theme.primarySoft : 'transparent', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
                    <T weight={active ? '800' : '500'} size={15} color={active ? theme.primary : theme.text}>{o.label}</T>
                    {active && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
