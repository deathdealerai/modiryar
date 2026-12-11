import React, { useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SelectRow, Dropdown, ListRow } from '../components/ui';
import { SchedulePoster } from '../components/SchedulePoster';
import { useStore, uid, ScheduleItem } from '../lib/store';
import { toFa } from '../lib/persian';
import { buildPosterData, buildPosterText, WEEK_DAYS } from '../lib/schedulePoster';
import { exportSchedulePdf, exportSchedulePng, ExportMode } from '../lib/scheduleExport';
import { shareText } from '../lib/share';
import { classOptions, findClass, scheduleItemsFor } from '../lib/domain/classes';

const DAYS = WEEK_DAYS;

/**
 * «برنامه کلاسی» — هم به‌صورت تمام‌صفحه (از «سایر امکانات») و هم
 * جاسازی‌شده در «امور آموزشی» (بین پرسنل مدرسه و برنامه امتحانی) استفاده می‌شود.
 */
export function Schedule({ embedded, onBack }: { embedded?: boolean; onBack?: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const [day, setDay] = useState(0);
  /** کلاس انتخاب‌شده در منوی کشویی بالای صفحه ('all' = همهٔ کلاس‌ها) */
  const [classFilterId, setClassFilterId] = useState<string>('all');
  const year = data.academicYear;
  const [open, setOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [range, setRange] = useState<'week' | 'day'>('week');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const posterRef = useRef<any>(null);
  const [form, setForm] = useState<ScheduleItem>({ id: '', day: 0, period: 1, subject: '', className: '', room: '', teacher: '', year });

  const selectedClass = findClass(data.classes, classFilterId);
  const classChoices = classOptions(data.classes);
  const items = scheduleItemsFor(data.schedule, { day, year, className: selectedClass?.name });

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3200); };

  const posterArgs = useMemo(() => ({
    schedule: data.schedule,
    year,
    school: data.profile.school,
    manager: data.profile.manager,
  }), [data.schedule, year, data.profile.school, data.profile.manager]);

  const dayPoster = useMemo(() => buildPosterData({ ...posterArgs, onlyDay: day }), [posterArgs, day]);
  const weekPoster = useMemo(() => buildPosterData(posterArgs), [posterArgs]);

  const fileNameBase = `modiryar-barname-${year}-${DAYS[day] || ''}`;

  const runExport = async (kind: 'pdf' | 'png' | 'text', mode: ExportMode = 'save') => {
    if (busy) return;
    setBusy(true);
    const data = range === 'week' ? weekPoster : dayPoster;
    try {
      if (kind === 'text') {
        const r = await shareText('برنامه کلاسی', buildPosterText(dayPoster));
        flash(r === 'copied' ? 'متن برنامه کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'failed' ? 'اشتراک‌گذاری متن ممکن نشد.' : 'متن برنامه آمادهٔ اشتراک‌گذاری شد.');
      } else if (kind === 'png') {
        const r = await exportSchedulePng(data, `${fileNameBase}.png`, posterRef.current, mode);
        flash(r === 'shared' ? 'تصویر برنامه به اشتراک گذاشته شد.' : r === 'saved' ? 'تصویر برنامه در دستگاه ذخیره شد.' : 'ساخت تصویر ممکن نشد.');
      } else {
        const r = await exportSchedulePdf(data, mode);
        flash(
          r === 'shared' ? 'PDF برنامه به اشتراک گذاشته شد.'
            : r === 'printed' ? 'پنجرهٔ چاپ باز شد؛ گزینهٔ «Save as PDF» را بزنید تا در دستگاه ذخیره شود.'
              : r === 'saved' ? 'فایل PDF در دستگاه ذخیره شد.'
                : 'ساخت PDF ممکن نشد.',
        );
      }
      setExportOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!form.subject.trim()) return;
    update((d) => {
      const exists = d.schedule.some((s) => s.id === form.id);
      const schedule = exists ? d.schedule.map((s) => (s.id === form.id ? form : s)) : [...d.schedule, { ...form, id: uid() }];
      return { ...d, schedule };
    });
    setOpen(false);
  };
  const remove = (id: string) => update((d) => ({ ...d, schedule: d.schedule.filter((s) => s.id !== id) }));
  const add = () => {
    setForm({
      id: '', day, period: (items.length + 1), subject: '',
      className: selectedClass?.name || '',
      room: '', teacher: '', year,
    });
    setOpen(true);
  };
  const edit = (it: ScheduleItem) => { setForm({ ...it, year: it.year || data.academicYear }); setOpen(true); };

  const exportButton = (
    <Pressable
      onPress={() => setExportOpen(true)}
      accessibilityLabel="اشتراک‌گذاری و ذخیرهٔ برنامه"
      style={{ width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}
    >
      <Ionicons name="share-social-outline" size={22} color="#fff" />
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && (
        <Header title="برنامه کلاسی" subtitle={`سال تحصیلی ${toFa(year)}`} onBack={onBack} right={exportButton} />
      )}
      <View style={{ paddingHorizontal: 16, paddingTop: embedded ? 10 : 12, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {/* منوی روز (راست) و منوی کلاس (چپ) کنار هم — درخواست کاربر در ۱٫۰٫۱۲ */}
        <Row style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Dropdown options={DAYS.map((d, i) => ({ label: d, value: String(i) }))} value={String(day)} onChange={(v) => setDay(Number(v))} title="انتخاب روز هفته" placeholder="انتخاب روز هفته" />
          </View>
          <View style={{ flex: 1 }}>
            <Dropdown
              options={[{ label: 'همهٔ کلاس‌ها', value: 'all' }, ...classChoices]}
              value={classFilterId}
              onChange={setClassFilterId}
              title="انتخاب کلاس"
              placeholder="انتخاب کلاس"
            />
          </View>
          {embedded && (
            <Pressable
              onPress={() => setExportOpen(true)}
              accessibilityLabel="اشتراک‌گذاری و ذخیرهٔ برنامه"
              style={{ marginBottom: 12, marginRight: 8, width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft, borderWidth: 1, borderColor: theme.border }}
            >
              <Ionicons name="share-social-outline" size={21} color={theme.primary} />
            </Pressable>
          )}
        </Row>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + (embedded ? 120 : 122), alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {items.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="برنامه‌ای ثبت نشده"
            subtitle={`برای ${DAYS[day]}${selectedClass ? ` — ${selectedClass.name}` : ''} در سال ${toFa(year)} زنگی اضافه کنید`}
          />
        ) : items.map((it) => (
          <Card key={it.id} style={{ marginBottom: 10 }} onPress={() => edit(it)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={12} style={{ flex: 1 }}>
                <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={11.5} color={theme.primary}>زنگ</T><T weight="800" color={theme.primary}>{toFa(it.period)}</T>
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="700" size={16}>{it.subject}</T>
                  <T size={12} color={theme.muted}>{it.className}{it.room ? ` • کلاس ${it.room}` : ''}{it.teacher ? ` • ${it.teacher}` : ''}</T>
                </View>
              </Row>
              <Pressable onPress={() => remove(it.id)} hitSlop={8}><Ionicons name="trash-outline" size={20} color={theme.danger} /></Pressable>
            </Row>
          </Card>
        ))}
      </ScrollView>

      <FAB onPress={add} bottom={embedded ? 96 : 104} />

      {/* پیام کوتاه نتیجهٔ خروجی */}
      {msg ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 74, alignItems: 'center' }} pointerEvents="none">
          <View style={{ backgroundColor: theme.dark ? theme.card : '#1B2559', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 }}>
            <T size={12.5} weight={'600'} color="#fff" center>{msg}</T>
          </View>
        </View>
      ) : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش زنگ' : 'افزودن زنگ'}>
        <Field label="نام درس" value={form.subject} onChangeText={(t) => setForm({ ...form, subject: t })} placeholder="مثلاً ریاضی" />
        <T size={13} weight={'600'} color={theme.subtext} style={{ marginBottom: 6 }}>کلاس</T>
        <Dropdown
          options={[
            { label: 'بدون کلاس', value: '' },
            ...classChoices,
            // اگر زنگ با نامی ذخیره شده که در فهرست کلاس‌ها نیست، همان نام حفظ می‌شود
            ...(form.className && !data.classes.some((c) => c.name === form.className)
              ? [{ label: `${form.className} (نام دلخواه)`, value: form.className }]
              : []),
          ]}
          value={form.className}
          onChange={(v) => setForm({ ...form, className: v })}
          title="انتخاب کلاس"
          placeholder="انتخاب کلاس"
        />
        <Field label="دبیر (اختیاری)" value={form.teacher || ''} onChangeText={(t) => setForm({ ...form, teacher: t })} placeholder="نام دبیر" />
        <Row gap={12}>
          <View style={{ flex: 1 }}><Field label="شماره زنگ" value={String(form.period)} onChangeText={(t) => setForm({ ...form, period: Number(t.replace(/[^0-9]/g, '')) || 1 })} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="شماره کلاس" value={form.room} onChangeText={(t) => setForm({ ...form, room: t })} placeholder="۱۰۲" /></View>
        </Row>
        <T size={13} weight={'600'} color={theme.subtext} style={{ marginBottom: 6 }}>روز هفته</T>
        <SelectRow options={DAYS.map((d, i) => ({ label: d, value: String(i) }))} value={String(form.day)} onChange={(v) => setForm({ ...form, day: Number(v) })} />
        <Button label="ذخیره" icon="save-outline" onPress={save} style={{ marginTop: 8 }} />
      </Sheet>

      <Sheet visible={exportOpen} onClose={() => setExportOpen(false)} title="اشتراک‌گذاری و ذخیره">
        <T size={13} weight={'600'} color={theme.subtext} style={{ marginBottom: 6 }}>کدام بازه؟</T>
        <SelectRow
          options={[{ label: 'کل هفته (شنبه تا پنجشنبه)', value: 'week' }, { label: `همان روز (${DAYS[day]})`, value: 'day' }]}
          value={range}
          onChange={(v) => setRange(v as 'week' | 'day')}
        />

        <T size={13} weight="800" color={theme.text} style={{ marginTop: 6, marginBottom: 6 }}>ذخیره در دستگاه</T>
        <ListRow icon="document-text-outline" iconColor="#DC2626" title="ذخیرهٔ PDF" subtitle="فایل PDF در پوشهٔ انتخابی ذخیره می‌شود" onPress={() => runExport('pdf', 'save')} />
        <ListRow icon="image-outline" iconColor="#2563EB" title="ذخیرهٔ تصویر PNG" subtitle="عکس برنامه در گالری/پوشهٔ دستگاه" onPress={() => runExport('png', 'save')} />

        <T size={13} weight="800" color={theme.text} style={{ marginTop: 14, marginBottom: 6 }}>اشتراک‌گذاری</T>
        <ListRow icon="share-social-outline" iconColor="#7C3AED" title="ارسال PDF در پیام‌رسان‌ها" subtitle="واتساپ، تلگرام، ایتا، بله، شاد و…" onPress={() => runExport('pdf', 'share')} />
        <ListRow icon="share-outline" iconColor="#0E9F6E" title="ارسال تصویر PNG" subtitle="ارسال عکس برنامه در شبکه‌های اجتماعی" onPress={() => runExport('png', 'share')} />
        <ListRow icon="chatbubble-ellipses-outline" iconColor="#0891B2" title="ارسال متن برنامه" subtitle={`متن فارسی برنامهٔ ${DAYS[day]}`} onPress={() => runExport('text')} />

        {busy ? <T size={12} color={theme.muted} center style={{ marginTop: 12 }}>در حال ساخت خروجی…</T> : null}
        {Platform.OS === 'web' ? (
          <T size={11.5} color={theme.muted} style={{ marginTop: 12, lineHeight: 18 }}>
            در نسخهٔ وب، ذخیرهٔ PDF از پنجرهٔ چاپ مرورگر انجام می‌شود؛ در آن پنجره «Save as PDF» را انتخاب کنید. ذخیرهٔ تصویر PNG مستقیم دانلود می‌شود.
          </T>
        ) : null}
      </Sheet>

      {/* پوستر پنهان برای گرفتن PNG در نسخهٔ بومی */}
      {Platform.OS !== 'web' ? (
        <View style={{ position: 'absolute', left: 0, top: 0, opacity: 1, transform: [{ translateX: -4000 }] }} pointerEvents="none">
          <SchedulePoster ref={posterRef} data={range === 'week' ? weekPoster : dayPoster} width={1080} />
        </View>
      ) : null}
    </View>
  );
}
