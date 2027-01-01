/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, Pressable, TextInput, ScrollView, Modal, StyleSheet, Animated, Platform, ViewStyle, StyleProp, ActivityIndicator } from 'react-native';
import { Ionicons } from '../../lib/icons';
import { LinearGradient } from 'expo-linear-gradient';
import { toEn } from '../../lib/persian';
import { getReduceMotion } from '../../lib/motionPref';
import { R, radiusFor, cardShadow, primaryGradient } from '../../lib/theme';
import { inkOn } from '../../lib/theme';
import { useTheme, useLayout } from './hooks';
import { useBottomObstruction } from '../../lib/useBottomObstruction';
import { T } from './typography';
import { Row } from './layout';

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
        style={{ flex: 1, fontFamily: 'VazirmatnMedium', fontSize: 14, color: theme.text, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 0, minHeight: 44 }}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="پاک کردن جست‌وجو" onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={17} color={theme.muted} />
        </Pressable>
      ) : null}
    </Row>
  );
}

/**
 * دکمهٔ اصلی برنامه — همهٔ حالت‌های چارچوب طراحی را دارد:
 *  Default · Pressed (جمع‌شدن نرم) · Disabled (کم‌رنگ و غیرفعال برای صفحه‌خوان)
 *  · Loading (چرخنده + قفل شدن لمس تا پایان کار)
 */
export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  style,
  disabled,
  loading,
  loadingLabel,
}: {
  label: string;
  onPress: () => void;
  icon?: any;
  variant?: 'primary' | 'ghost' | 'danger' | 'soft';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  /** وقتی true است، دکمه چرخنده نشان می‌دهد و لمس را قفل می‌کند (جلوگیری از ثبت دوباره) */
  loading?: boolean;
  /** متنی که هنگام بارگذاری جای برچسب می‌آید (پیش‌فرض: «کمی صبر کنید…») */
  loadingLabel?: string;
}) {
  const isLocked = !!disabled || !!loading;
  const theme = useTheme();
  const scale = React.useRef(new Animated.Value(1)).current;
  /**
   * محافظ «لمس تکراری».
   * باگ واقعی: سه ضربهٔ سریع روی «ذخیره» سه دانش‌آموز تکراری ساخت، چون
   * بستن پنجره پس از رندر رخ می‌دهد. هر فشردن تا ۵۰۰ میلی‌ثانیه پس از
   * فشردن قبلی نادیده گرفته می‌شود (پس هر عملیات پرریسک فقط یک بار اجرا می‌شود).
   */
  const lastPress = React.useRef(0);
  const handlePress = React.useCallback(() => {
    const now = Date.now();
    if (now - lastPress.current < 500) return;
    lastPress.current = now;
    onPress();
  }, [onPress]);
  const to = (v: number) => getReduceMotion() ? scale.setValue(1) : Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 5 }).start();
  const map: Record<string, { fg: string; bg?: string; border?: string }> = {
    primary: { fg: '#fff' },
    danger: { fg: '#fff', bg: theme.danger },
    soft: { fg: theme.primary, bg: theme.primarySoft },
    ghost: { fg: theme.primary, bg: 'transparent', border: theme.border },
  };
  const c = map[variant];
  const content = (
    <Row gap={8} style={{ alignItems: 'center', justifyContent: 'center' }}>
      {loading ? (
        <ActivityIndicator size="small" color={c.fg} />
      ) : (
        icon && <Ionicons name={icon} size={18} color={c.fg} />
      )}
      <T weight="700" color={c.fg} size={15}>{loading ? loadingLabel || 'کمی صبر کنید…' : label}</T>
    </Row>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isLocked, busy: !!loading }}
      disabled={isLocked}
      onPressIn={() => to(0.97)}
      onPressOut={() => to(1)}
      onPress={handlePress}
      style={style}
    >
      <Animated.View style={{ transform: [{ scale }], opacity: disabled && !loading ? 0.5 : 1 }}>
        {variant === 'primary' ? (
          <LinearGradient
            colors={primaryGradient(theme)}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ borderRadius: radiusFor.control, paddingVertical: 14, paddingHorizontal: 18, shadowColor: theme.primary, shadowOpacity: 0.32, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}
          >
            {content}
          </LinearGradient>
        ) : (
          <View style={{ backgroundColor: c.bg, borderRadius: radiusFor.control, paddingVertical: 14, paddingHorizontal: 18, borderWidth: c.border ? 1 : 0, borderColor: c.border }}>
            {content}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

/**
 * ورودی فرم با «حالت خطا» و دسترس‌پذیری:
 *  • پیام اعتبارسنجی زیر همان ورودی، با رنگ danger و aria-live (صفحه‌خوان می‌خواند)
 *  • aria-invalid روی ورودی خطادار و aria-describedby به متن خطا
 *  • برچسب دسترس‌پذیر (aria-label) حتی وقتی placeholder خالی است
 *  • حاشیهٔ فوکوس ۱٫۵px و متن برچسب پررنگ‌تر در حالت فوکوس
 */
export function Field({
  label, value, onChangeText, placeholder, multiline, keyboardType, hint, error, required, id,
}: {
  label: string; value: string; onChangeText: (t: string) => void; placeholder?: string;
  multiline?: boolean; keyboardType?: any; hint?: string; error?: string; required?: boolean; id?: string;
}) {
  const theme = useTheme();
  const [focused, setFocused] = React.useState(false);
  const fieldId = id || `f-${label.replace(/\s+/g, '-')}`;
  const errId = `${fieldId}-err`;
  const bad = !!error;
  const numeric = ['number-pad', 'numeric', 'phone-pad', 'decimal-pad'].includes(keyboardType);
  return (
    <View style={{ gap: 7, marginBottom: bad ? 10 : 14 }}>
      <Row gap={5}>
        <T size={12.5} weight="600" color={bad ? theme.danger : focused ? theme.primary : theme.subtext}>{label}</T>
        {required ? <T size={12.5} weight="700" color={theme.danger}>*</T> : null}
        {hint ? <T size={11.5} color={theme.muted}>({hint})</T> : null}
      </Row>
      <TextInput
        nativeID={fieldId}
        accessibilityLabel={required ? `${label} (الزامی)` : label}
        aria-invalid={bad}
        aria-describedby={bad ? errId : undefined}
        value={value}
        onChangeText={numeric ? (t) => onChangeText(toEn(t)) : onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        multiline={multiline}
        keyboardType={keyboardType}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          fontFamily: 'VazirmatnMedium',
          backgroundColor: focused ? theme.card : theme.cardAlt,
          borderWidth: bad || focused ? 1.5 : 1,
          borderColor: bad ? theme.danger : focused ? theme.primary : theme.border,
          borderRadius: radiusFor.control,
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 12,
          color: theme.text,
          textAlign: 'right',
          writingDirection: numeric ? 'ltr' : 'rtl',
          ...(numeric && Platform.OS === 'web' ? { direction: 'ltr' as const, unicodeBidi: 'isolate' } : {}),
          fontSize: 15,
          minHeight: multiline ? 96 : 48,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
      {bad ? (
        <View
          nativeID={errId}
          accessibilityLiveRegion="polite"
          role="alert"
          style={{ flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 5, minHeight: 20 }}
        >
          <Ionicons name="alert-circle" size={14} color={theme.danger} style={{ marginTop: 1 }} />
          <T size={12} weight="600" color={theme.danger} style={{ flex: 1, lineHeight: 18 }}>{error}</T>
        </View>
      ) : null}
    </View>
  );
}

export function FAB({ onPress, icon = 'add', bottom = 24, label = 'افزودن', innerRef }: { onPress: () => void; icon?: any; bottom?: number; label?: string; /** هدف نورافکن راهنما */ innerRef?: any }) {
  const theme = useTheme();
  const { fabLeft } = useLayout();
  // هر نوار شناور پایین صفحه (مثل «نصب برنامه») ارتفاعش را اعلام می‌کند
  const obstruction = useBottomObstruction();
  const scale = React.useRef(new Animated.Value(1)).current;
  const to = (v: number) => getReduceMotion() ? scale.setValue(1) : Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 30, bounciness: 8 }).start();
  const SIZE = 58;
  const RADIUS = 20;
  return (
    <Animated.View
      ref={innerRef as any}
      collapsable={false}
      style={{
        position: 'absolute',
        bottom: obstruction > 0 ? Math.max(bottom, obstruction + 10) : bottom,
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
        accessibilityRole="button"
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

export function SelectRow({ options, value, onChange }: { options: { label: string; value: string }[]; value: string; onChange: (v: string) => void }) {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }} contentContainerStyle={{ flexDirection: 'row-reverse', gap: 8 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={{ paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12, minHeight: 44, justifyContent: 'center', backgroundColor: active ? theme.primary : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}>
            <T weight="600" size={14} color={active ? inkOn(theme.primary) : theme.subtext}>{o.label}</T>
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
