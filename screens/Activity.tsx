/**
 * مدیریار — گزارش فعالیت.
 * چه کسی، چه زمانی، چه کاری کرد. برای شفافیت بین مدیر و معاون.
 */
import React from 'react';
import { View, ScrollView } from 'react-native';
import { Header } from '../components/Header';
import { T, Card, EmptyState, Row, Button, useTheme, useLayout } from '../components/ui';
import { Ionicons } from '../lib/icons';
import { useStore } from '../lib/store';
import { toFa, toJalali } from '../lib/persian';
import { ROLE_LABEL } from '../lib/perm';

const ACTION_LABEL: Record<string, string> = {
  'user.switch': 'ورود به برنامه',
  'user.add': 'افزودن کاربر',
  'user.remove': 'حذف کاربر',
  'user.pin': 'تغییر رمز کاربر',
  'user.toggle': 'فعال/غیرفعالکردن کاربر',
  'student.create': 'افزودن دانش‌آموز',
  'student.edit': 'ویرایش دانش‌آموز',
  'student.delete': 'حذف دانش‌آموز',
  'teacher.create': 'افزودن پرسنل',
  'teacher.edit': 'ویرایش پرسنل',
  'teacher.delete': 'حذف پرسنل',
  'class.create': 'افزودن کلاس',
  'class.delete': 'حذف کلاس',
  'finance.create': 'ثبت سند مالی',
  'finance.edit': 'ویرایش سند مالی',
  'finance.delete': 'حذف سند مالی',
  'attendance.save': 'ثبت حضور و غیاب',
  'settings.update': 'تغییر تنظیمات',
  'backup.restore': 'بازگردانی پشتیبان',
  'data.clearSample': 'حذف دادهٔ نمونه',
};

function stamp(ts: number): string {
  const d = new Date(ts);
  try {
    const [jy, jm, jd] = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return toFa(`${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')} · ${hh}:${mm}`);
  } catch {
    return toFa(d.toISOString().slice(0, 16).replace('T', ' '));
  }
}

export function Activity({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const { gutter, contentWidth } = useLayout();
  const { audit, clearAudit, role, logEvent } = useStore();
  const canClear = role === 'owner';

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="گزارش فعالیت" subtitle={`${toFa(audit.length)} رویداد آخر`} onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 120, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {audit.length === 0 ? (
          <EmptyState icon="time-outline" title="هنوز رویدادی ثبت نشده" subtitle="هر ثبت، ویرایش و حذف این‌جا با نام کاربر و ساعت می‌آید." />
        ) : (
          audit.map((e) => (
            <Card key={e.id} style={{ marginBottom: 8, paddingVertical: 11 }}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Row gap={8} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={e.role === 'owner' ? 'shield-checkmark-outline' : 'person-outline'} size={16} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={13.5} weight="700" numberOfLines={1}>{ACTION_LABEL[e.action] || e.action}</T>
                    <T size={11} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>
                      {e.userName} · {ROLE_LABEL[e.role]}
                      {e.detail ? ` · ${e.detail}` : ''}
                    </T>
                  </View>
                </Row>
                <T size={10.5} color={theme.subtext}>{stamp(e.ts)}</T>
              </Row>
            </Card>
          ))
        )}

        {canClear && audit.length > 0 ? (
          <View style={{ marginTop: 10 }}>
            <Button
              label="پاک‌کردن گزارش"
              variant="ghost"
              icon="trash-outline"
              onPress={() => {
                clearAudit();
                logEvent('settings.update', 'گزارش فعالیت پاک شد');
              }}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
