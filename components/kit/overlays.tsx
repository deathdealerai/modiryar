/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, Pressable, ScrollView, Modal, KeyboardAvoidingView, StyleSheet, Platform, Animated, PanResponder } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { radiusFor } from '../../lib/theme';
import { useTheme } from './hooks';
import { T } from './typography';

/**
 * شیت پایین‌کشویی با اسکرول تضمین‌شده.
 *
 * چرا این‌طور نوشته شده؟ (رفع ایراد «دکمهٔ پایین شیت در دسترس نیست»)
 *   • قاب شیت با `maxHeight` + `flexShrink` محدود می‌شود تا از صفحه بلندتر نشود.
 *   • محتوا داخل ScrollView با `minHeight: 0` است؛ بدون آن، در چیدمان فلکس
 *     ارتفاع آزاد می‌ماند و اسکرول فعال نمی‌شود (محتوای بلند مثل فهرست پایه‌ها).
 *   • لایهٔ تاریک پس‌زمینه با `absoluteFill` است تا در چیدمان فلکس دخالت نکند.
 *   • پایین محتوا `insets.bottom` اضافه می‌شود تا دکمهٔ آخر زیر نوار خانه نرود.
 */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  /**
   * حرکت لمسی (Gesture): کشیدن شیت به پایین آن را می‌بندد — رفتار بومیِ iOS/Android.
   * چرا PanResponder و نه کتابخانهٔ جدید؟ «بدون اخلال در عملکرد»: هیچ وابستگی
   * تازه‌ای اضافه نمی‌شود و کشیدن از دستگیره/نوار عنوان انجام می‌شود تا اسکرول
   * محتوای داخل شیت قفل نشود.
   */
  const dragY = React.useRef(new Animated.Value(0)).current;
  const startY = React.useRef(0);
  const pan = React.useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => {
        startY.current = 0;
        dragY.stopAnimation((v: number) => {
          startY.current = v;
        });
      },
      onPanResponderMove: (_e, g) => {
        const next = Math.max(0, startY.current + g.dy);
        dragY.setValue(next);
      },
      onPanResponderRelease: (_e, g) => {
        const shouldClose = startY.current + g.dy > 96 || g.vy > 0.85;
        if (shouldClose) {
          Animated.timing(dragY, { toValue: 900, duration: 160, useNativeDriver: false }).start(() => {
            dragY.setValue(0);
            onClose();
          });
        } else {
          Animated.spring(dragY, { toValue: 0, useNativeDriver: false, speed: 30, bounciness: 4 }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragY, { toValue: 0, useNativeDriver: false }).start();
      },
    }),
  ).current;
  // باز شدن دوباره: شیت همیشه از جای اصلی شروع کند
  React.useEffect(() => {
    if (visible) dragY.setValue(0);
  }, [visible, dragY]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled
      >
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }}>
          {/* بستن با لمس بیرون — لایهٔ مطلق تا ارتفاع شیت را تحت تأثیر نگذارد */}
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="بستن" />
          <Animated.View
            style={{
              backgroundColor: theme.bg,
              borderTopLeftRadius: radiusFor.sheet,
              borderTopRightRadius: radiusFor.sheet,
              maxHeight: '92%',
              paddingTop: 8,
              width: '100%',
              maxWidth: 680,
              alignSelf: 'center',
              flexShrink: 1,
              overflow: 'hidden',
              transform: [{ translateY: dragY }],
            }}
          >
            {/* ناحیهٔ کشیدن: دستگیره + نوار عنوان (لمس ۴۴px برای انگشت) */}
            <View {...pan.panHandlers} accessibilityLabel="کشیدن به پایین برای بستن" accessibilityHint="شیت با کشیدن به پایین بسته می‌شود">
              <View style={{ alignItems: 'center', paddingVertical: 8 }}>
                <View style={{ width: 40, height: 4.5, borderRadius: 3, backgroundColor: theme.border }} />
              </View>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
                <T size={18} weight="800">{title}</T>
                <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="بستن" style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="close" size={18} color={theme.subtext} />
                </Pressable>
              </View>
            </View>
            <ScrollView
              style={{ flexGrow: 0, flexShrink: 1, minHeight: 0 }}
              contentContainerStyle={{ padding: 20, paddingBottom: 28 + insets.bottom }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator
            >
              {children}
            </ScrollView>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
