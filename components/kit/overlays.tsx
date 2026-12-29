/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
import React from 'react';
import { View, Pressable, ScrollView, Modal, KeyboardAvoidingView, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../../lib/icons';
import { R } from '../../lib/theme';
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
          <View
            style={{
              backgroundColor: theme.bg,
              borderTopLeftRadius: R.xl,
              borderTopRightRadius: R.xl,
              maxHeight: '92%',
              paddingTop: 8,
              width: '100%',
              maxWidth: 680,
              alignSelf: 'center',
              flexShrink: 1,
              overflow: 'hidden',
            }}
          >
            <View style={{ alignItems: 'center', paddingVertical: 6 }}>
              <View style={{ width: 40, height: 4.5, borderRadius: 3, backgroundColor: theme.border }} />
            </View>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
              <T size={18} weight="800">{title}</T>
              <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="بستن" style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={18} color={theme.subtext} />
              </Pressable>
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
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
