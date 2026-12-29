import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable, Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { inkOn } from '../lib/theme';
import { Header } from '../components/Header';
import { T, Card, Row, Sheet, Field, Button, EmptyState, Pill, useTheme, useLayout, SectionHeader } from '../components/ui';
import { useToast } from '../components/kit/snackbar';
import { useStore } from '../lib/store';
import { toFa, todayJalali, formatJalali, toGregorian, toJalali, jalaliKey } from '../lib/persian';
import { addDaysToKey } from '../lib/domain/attendanceReport';
import {
  AbsentRow,
  absenteesIn,
  buildAbsenceMessage,
  followUpStats,
  markFollowUp,
  normalizePhone,
  clearFollowUp,
} from '../lib/domain/followup';

type Range = { key: 'today' | 'week'; label: string };

const RANGES: Range[] = [
  { key: 'today', label: 'امروز' },
  { key: 'week', label: '۷ روز اخیر' },
];

const STATUS_META = {
  messaged: { label: 'پیام فرستاده شد', icon: 'chatbubble-ellipses-outline', color: '#2563EB' },
  called: { label: 'تماس گرفته شد', icon: 'call-outline', color: '#B45309' },
  resolved: { label: 'پیگیری شد', icon: 'checkmark-circle-outline', color: '#16A34A' },
} as const;

/** کلید امروز به وقت شمسی — همان چیزی که ثبت حضور استفاده می‌کند */
function todayKey(): string {
  const [y, m, d] = todayJalali();
  return jalaliKey(y, m, d);
}

function jalaliOfKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  try {
    return formatJalali(y, m, d);
  } catch {
    return key;
  }
}

export function FollowUp({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update, logEvent } = useStore();
  const { contentWidth } = useLayout();
  const toast = useToast();

  const [range, setRange] = useState<Range['key']>('today');
  const [sheetRow, setSheetRow] = useState<AbsentRow | null>(null);
  const [note, setNote] = useState('');

  const keys = useMemo(() => {
    const t = todayKey();
    if (range === 'today') return [t];
    const out: string[] = [];
    for (let i = 0; i < 7; i += 1) out.push(addDaysToKey(t, -i));
    return out;
  }, [range]);

  const rows = useMemo(() => absenteesIn(data, keys), [data, keys]);
  const stats = useMemo(() => followUpStats(data, keys), [data, keys]);
  const pendingRows = rows.filter((r) => !r.status);
  const doneRows = rows.filter((r) => r.status);

  const setStatus = (row: AbsentRow, status: 'messaged' | 'called' | 'resolved', channel?: 'sms' | 'call' | 'inperson', extra?: string) => {
    update((d) => ({
      ...d,
      followups: markFollowUp(d.followups || [], row, status, channel, extra),
    }));
    logEvent('followup.save', `${row.studentName} · ${status}`);
    toast(status === 'messaged' ? 'پیام برای ولی ثبت شد' : status === 'called' ? 'تماس ثبت شد' : 'پیگیری تکمیل شد');
  };

  const undo = (row: AbsentRow) => {
    update((d) => ({ ...d, followups: clearFollowUp(d.followups || [], row.id) }));
    logEvent('followup.undo', row.studentName);
  };

  /** باز کردن پیامک گوشی با متن آماده — بدون هیچ پنل و هزینه‌ای */
  const sendSms = (row: AbsentRow) => {
    const body = buildAbsenceMessage({
      studentName: row.studentName,
      className: row.className,
      dateKey: row.dateKey,
      school: data.profile.school,
      manager: data.profile.manager,
    });
    const phone = normalizePhone(row.parentPhone);
    const url = Platform.OS === 'web' ? `sms:${phone}?&body=${encodeURIComponent(body)}` : `sms:${phone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}`;
    setStatus(row, 'messaged', 'sms');
    openUrl(url);
  };

  const callParent = (row: AbsentRow) => {
    const phone = normalizePhone(row.parentPhone);
    setStatus(row, 'called', 'call');
    if (phone) openUrl(`tel:${phone}`);
    else toast('شمارهٔ ولی ثبت نشده است', 'alert-circle-outline');
  };

  const openUrl = (url: string) => {
    Linking.openURL(url).catch(() => toast('باز کردن پیام‌رسان ممکن نشد', 'alert-circle-outline'));
  };

  const RowCard = ({ r }: { r: AbsentRow }) => {
    const meta = r.status ? STATUS_META[r.status] : null;
    return (
      <Card style={{ marginBottom: 10, paddingVertical: 13 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Row gap={11} style={{ flex: 1 }}>
            <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={meta ? (meta.icon as any) : 'alert-circle-outline'} size={19} color={meta ? meta.color : theme.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="800" size={14.5} numberOfLines={1}>{r.studentName}</T>
              <T size={12} color={theme.muted} numberOfLines={1}>
                {r.className} · {jalaliOfKey(r.dateKey)}
                {r.parentPhone ? ` · ${toFa(normalizePhone(r.parentPhone))}` : ' · بدون شمارهٔ ولی'}
              </T>
              {r.note ? <T size={11.5} color={theme.subtext} style={{ marginTop: 4 }} numberOfLines={2}>{r.note}</T> : null}
            </View>
          </Row>
          {meta ? <Pill label={meta.label} color={meta.color} bg={theme.cardAlt} /> : <Pill label="در انتظار" color={theme.warning} bg={theme.cardAlt} />}
        </Row>

        <Row gap={8} style={{ marginTop: 11 }}>
          <SmallBtn icon="chatbubble-ellipses-outline" label="پیام آماده" onPress={() => sendSms(r)} color={theme.primary} />
          <SmallBtn icon="call-outline" label="تماس" onPress={() => callParent(r)} color={theme.subtext} />
          <SmallBtn icon="checkmark-done-outline" label={r.status ? 'ویرایش' : 'پیگیری شد'} onPress={() => { setNote(r.note || ''); setSheetRow(r); }} color={theme.success} />
          {r.status ? <SmallBtn icon="refresh-outline" label="بازگشت" onPress={() => undo(r)} color={theme.muted} /> : null}
        </Row>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="پیگیری غیبت" subtitle="از ثبت حضور تا اطلاع ولی — همه‌چیز مستند" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <T weight="800" size={13}>خلاصهٔ پیگیری</T>
            <T size={12} color={theme.subtext}>{range === 'today' ? jalaliOfKey(keys[0]) : '۷ روز اخیر'}</T>
          </Row>
          <Row gap={8}>
            <Stat label="غایب" value={stats.total} color={theme.warning} />
            <Stat label="در انتظار" value={stats.pending} color={theme.danger} />
            <Stat label="پیگیری‌شده" value={stats.total - stats.pending} color={theme.success} />
            <Stat label="درصد پوشش" value={stats.coveredPercent} suffix="٪" color={theme.primary} />
          </Row>
        </Card>

        <Row gap={8} style={{ marginBottom: 12 }}>
          {RANGES.map((r) => {
            const active = range === r.key;
            return (
              <Pressable
                key={r.key}
                accessibilityRole="button"
                accessibilityLabel={`بازهٔ ${r.label}`}
                accessibilityState={{ selected: active }}
                onPress={() => setRange(r.key)}
                style={{ flex: 1, paddingVertical: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, alignItems: 'center', backgroundColor: active ? theme.primary : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}
              >
                <T size={12.5} weight="700" color={active ? inkOn(theme.primary) : theme.subtext}>{r.label}</T>
              </Pressable>
            );
          })}
        </Row>

        {pendingRows.length ? (
          <>
            <SectionHeader icon="alert-circle-outline" title={`در انتظار پیگیری (${toFa(pendingRows.length)})`} subtitle="تا بسته نشدن، در این فهرست می‌مانند و در گزارش هفتگی می‌آیند" />
            {pendingRows.map((r) => <RowCard key={r.id} r={r} />)}
          </>
        ) : null}

        {doneRows.length ? (
          <>
            <SectionHeader icon="checkmark-done-outline" title={`پیگیری‌شده (${toFa(doneRows.length)})`} subtitle="سابقهٔ اقدام‌ها با تاریخ حفظ می‌شود" />
            {doneRows.map((r) => <RowCard key={r.id} r={r} />)}
          </>
        ) : null}

        {!rows.length ? (
          <EmptyState
            icon="checkmark-circle-outline"
            title="غیبتی برای پیگیری نیست"
            subtitle={range === 'today' ? 'امروز برای کلاس‌ها غیبتی ثبت نشده است.' : 'در ۷ روز اخیر غیبتی ثبت نشده است.'}
          />
        ) : null}
      </ScrollView>

      <Sheet visible={!!sheetRow} onClose={() => setSheetRow(null)} title="ثبت پیگیری">
        {sheetRow ? (
          <View>
            <T size={13} color={theme.subtext} style={{ marginBottom: 10 }} numberOfLines={1}>
              {sheetRow.studentName} · {sheetRow.className} · {jalaliOfKey(sheetRow.dateKey)}
            </T>
            <Field label="یادداشت پیگیری (اختیاری)" value={note} onChangeText={setNote} placeholder="مثلاً: پدر گفتند بیمار است و گواهی می‌آورند" />
            <Row gap={8} style={{ marginTop: 12 }}>
              <Button label="پیام فرستادم" icon="chatbubble-ellipses-outline" variant="soft" onPress={() => { setStatus(sheetRow, 'messaged', 'sms', note); setSheetRow(null); }} />
              <Button label="تماس گرفتم" icon="call-outline" variant="soft" onPress={() => { setStatus(sheetRow, 'called', 'call', note); setSheetRow(null); }} />
            </Row>
            <View style={{ height: 10 }} />
            <Button label="پیگیری کامل شد" icon="checkmark-done-outline" onPress={() => { setStatus(sheetRow, 'resolved', 'inperson', note); setSheetRow(null); }} />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

function Stat({ label, value, color, suffix }: { label: string; value: number; color: string; suffix?: string }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.card, borderRadius: 14, paddingVertical: 10, alignItems: 'center', gap: 2 }}>
      <T weight="800" size={17} color={color}>{toFa(value)}{suffix || ''}</T>
      <T size={11.5} color={theme.muted} numberOfLines={1}>{label}</T>
    </View>
  );
}

function SmallBtn({ icon, label, onPress, color }: { icon: string; label: string; onPress: () => void; color: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: 11, backgroundColor: theme.cardAlt }}
    >
      <Ionicons name={icon as any} size={15} color={color} />
      <T size={11.5} weight="700" color={color} numberOfLines={1}>{label}</T>
    </Pressable>
  );
}
