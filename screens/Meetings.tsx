import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, Pill, useTheme, useLayout, SelectRow, SectionHeader, SearchField, Dropdown } from '../components/ui';
import { DateField, TimeField } from '../components/Fields';
import { Segmented } from '../components/Segmented';
import { useStore, uid, ParentMeeting, AudioNote, filterYear } from '../lib/store';
import { deleteAudioRef } from '../lib/audio';
import { toFa, todayJalali, jalaliKey } from '../lib/persian';
import { VoiceNoteSheet, AudioNoteRow } from '../components/VoiceNoteSheet';
import { Visits } from './Visits';
import { useUndo } from '../components/kit/snackbar';
import { exportPdfDoc, type PdfExportMode } from '../lib/reportPdf';
import { meetingsListDoc } from '../lib/reportDocs';

type Tab = 'meetings' | 'visits';

/** «جلسات با اولیا» — جلسات فردی/کلاسی + مراجعات حضوری + یادداشت صوتی */
export function Meetings({ onBack, embedded = false, initialTab }: { onBack?: () => void; embedded?: boolean; initialTab?: Tab }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const undo = useUndo();
  const [tab, setTab] = useState<Tab>(initialTab || 'meetings');
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [form, setForm] = useState<ParentMeeting>({ id: '', parent: '', student: '', className: '', scope: 'student', date: '', time: '', topic: '', done: false });
  const [audioFor, setAudioFor] = useState<ParentMeeting | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const todayKey = useMemo(() => { const [y, m, d] = todayJalali(); return jalaliKey(y, m, d); }, []);

  const allStudents = useMemo(
    () => data.classes.flatMap((c) => c.students.map((s) => ({ id: s.id, name: s.name, className: c.name }))),
    [data.classes],
  );

  const filtered = useMemo(() => {
    const s = q.trim();
    const mine = filterYear(data.meetings, data.academicYear);
    const list = s ? mine.filter((m) => `${m.parent} ${m.student} ${m.className || ''} ${m.topic}`.includes(s)) : mine;
    return [...list].sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1));
  }, [data.meetings, data.academicYear, q]);
  const pending = filtered.filter((m) => !m.done);
  const doneList = filtered.filter((m) => m.done);

  const save = () => { if (form.scope === 'student' ? !form.parent.trim() : !form.className?.trim()) return; update((d) => { const exists = d.meetings.some((e) => e.id === form.id); return { ...d, meetings: exists ? d.meetings.map((e) => (e.id === form.id ? { ...e, ...form, year: form.year || d.academicYear } : e)) : [...d.meetings, { ...form, id: uid(), year: form.year || d.academicYear }] }; }); setOpen(false); };
  const remove = (id: string) => {
    const before = data;
    update((d) => ({ ...d, meetings: d.meetings.filter((e) => e.id !== id) }));
    undo.show('جلسه حذف شد', () => update(() => before));
  };
  const toggle = (id: string) => update((d) => ({ ...d, meetings: d.meetings.map((e) => (e.id === id ? { ...e, done: !e.done } : e)) }));

  const addAudio = (meetingId: string, audio: AudioNote) =>
    update((d) => ({ ...d, meetings: d.meetings.map((e) => (e.id === meetingId ? { ...e, audioNotes: [...(e.audioNotes || []), audio] } : e)) }));
  const removeAudio = (meetingId: string, audioId: string) => {
    // فایل صوتی هم پاک شود تا حافظهٔ دستگاه پر نشود
    const target = data.meetings.find((e) => e.id === meetingId)?.audioNotes?.find((a) => a.id === audioId);
    if (target?.uri) void deleteAudioRef(target.uri);
    update((d) => ({ ...d, meetings: d.meetings.map((e) => (e.id === meetingId ? { ...e, audioNotes: (e.audioNotes || []).filter((a) => a.id !== audioId) } : e)) }));
  };

  const nameOf = (m: ParentMeeting) => (m.scope === 'class' ? m.className || 'کلاس' : m.student || m.parent);

  /** خروجی چاپی فهرست جلسات — PDF واقعی در حافظهٔ دستگاه */
  const [pdfMsg, setPdfMsg] = useState('');
  const [pdfBusy, setPdfBusy] = useState<PdfExportMode | null>(null);
  const exportList = async (mode: PdfExportMode) => {
    if (pdfBusy) return;
    if (!filtered.length) {
      setPdfMsg('فهرست خالی است؛ اول جلسه‌ای ثبت کنید.');
      return;
    }
    setPdfBusy(mode);
    const doc = meetingsListDoc(filtered, {
      info: { school: data.profile.school, manager: data.profile.manager, academicYear: data.academicYear },
      rangeText: `سال تحصیلی ${toFa(data.academicYear)}`,
    });
    const res = await exportPdfDoc(doc, `jalesat-olia-${data.academicYear}`, mode, { brand: data.profile.school || 'مدیریار' });
    setPdfBusy(null);
    setPdfMsg(
      res === 'saved'
        ? 'فهرست جلسات به PDF تبدیل و در حافظهٔ دستگاه ذخیره شد.'
        : res === 'printed'
          ? 'PDF فهرست جلسات ساخته شد و پنجرهٔ چاپ باز شد.'
          : res === 'shared'
            ? 'PDF فهرست جلسات آمادهٔ اشتراک‌گذاری است.'
            : 'ساخت PDF ممکن نشد.',
    );
  };

  const MeetingCard = ({ m }: { m: ParentMeeting }) => {
    const notes = m.audioNotes || [];
    const isOpen = expanded === m.id;
    return (
      <Card style={{ marginBottom: 10, paddingVertical: 13, opacity: m.done ? 0.72 : 1 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Row gap={12} style={{ flex: 1 }}>
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={m.scope === 'class' ? 'people' : 'person'} size={19} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="700" numberOfLines={1}>{m.scope === 'class' ? `جلسهٔ کلاسی ${m.className}` : m.parent}</T>
              <T size={12} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>{m.scope === 'class' ? 'جلسهٔ عمومی اولیای کلاس' : `دانش‌آموز: ${m.student}`}</T>
            </View>
          </Row>
          <Pressable onPress={() => remove(m.id)} accessibilityLabel="حذف" hitSlop={12} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
        </Row>
        {!!m.topic && <T size={13} color={theme.subtext} style={{ lineHeight: 22 }}>{m.topic}</T>}
        <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
          <Pill label={`${toFa(m.date)}${m.time ? ` • ${toFa(m.time)}` : ''}`} color={theme.subtext} bg={theme.cardAlt} />
          <Pressable onPress={() => toggle(m.id)} hitSlop={6}>
            <Pill label={m.done ? 'انجام شد' : 'در انتظار'} color={m.done ? theme.success : theme.warning} bg={(m.done ? theme.success : theme.warning) + '18'} />
          </Pressable>
        </Row>

        <Row gap={8} style={{ marginTop: 10, alignItems: 'center' }}>
          <Pressable
            accessibilityLabel="ضبط یادداشت صوتی"
            onPress={() => setAudioFor(m)}
            style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: theme.primarySoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
          >
            <Ionicons name="mic-outline" size={16} color={theme.primary} />
            <T size={12} weight="700" color={theme.primary}>ضبط یادداشت صوتی</T>
          </Pressable>
          {notes.length > 0 && (
            <Pressable
              accessibilityLabel="نمایش یادداشت‌های صوتی"
              onPress={() => setExpanded(isOpen ? null : m.id)}
              style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: theme.cardAlt, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
            >
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={15} color={theme.subtext} />
              <T size={12} weight="700" color={theme.subtext}>{toFa(notes.length)} یادداشت صوتی</T>
            </Pressable>
          )}
        </Row>

        {isOpen && notes.map((a) => (
          <View key={a.id} style={{ marginTop: 8 }}>
            <AudioNoteRow
              uri={a.uri}
              label={`${a.title ? a.title + ' — ' : ''}${a.studentName}`}
              meta={`${toFa(a.date)}${a.durationSec ? ` • ${toFa(Math.round(a.durationSec / 60))}:${toFa(String(a.durationSec % 60).padStart(2, '۰'))}` : ''}`}
              onRemove={() => removeAudio(m.id, a.id)}
            />
          </View>
        ))}
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && <Header title="جلسات با اولیا" subtitle="جلسات فردی و کلاسی، یادداشت صوتی و مراجعات" onBack={onBack} />}
      <View style={{ paddingHorizontal: gutter, paddingTop: embedded ? 10 : 12, paddingBottom: 2, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Segmented
          value={tab}
          onChange={(k) => setTab(k as Tab)}
          items={[
            { key: 'meetings', label: 'جلسات با اولیا', icon: 'people-circle-outline' },
            { key: 'visits', label: 'مراجعات', icon: 'walk-outline' },
          ]}
        />
      </View>

      {tab === 'visits' ? (
        <Visits embedded />
      ) : (
        <>
          <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
            <SearchField value={q} onChangeText={setQ} placeholder="جستجوی ولی، دانش‌آموز یا موضوع" />
            {/* خروجی چاپی فهرست جلسات (PDF در دستگاه) */}
            <Row gap={8} style={{ marginTop: -4, marginBottom: 12 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="ذخیرهٔ فهرست جلسات به PDF"
                onPress={() => exportList('save')}
                style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: theme.primarySoft, borderRadius: 12, paddingVertical: 10 }}
              >
                <Ionicons name={pdfBusy === 'save' ? 'hourglass-outline' : 'document-text-outline'} size={16} color={theme.primary} />
                <T size={12.5} weight="700" color={theme.primary}>{pdfBusy === 'save' ? 'در حال ساخت…' : 'PDF فهرست'}</T>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="چاپ فهرست جلسات"
                onPress={() => exportList('print')}
                style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: theme.cardAlt, borderRadius: 12, paddingVertical: 10 }}
              >
                <Ionicons name="print-outline" size={16} color={theme.subtext} />
                <T size={12.5} weight="700" color={theme.subtext}>چاپ فهرست</T>
              </Pressable>
            </Row>
            {!!pdfMsg && <T size={11.5} color={theme.primary} style={{ marginBottom: 10 }}>{pdfMsg}</T>}
            {filtered.length === 0 ? (
              <EmptyState icon="people-circle-outline" title={q ? 'نتیجه‌ای پیدا نشد' : 'جلسه‌ای ثبت نشده'} subtitle={q ? 'عبارت دیگری را امتحان کنید' : 'با دکمه + جلسهٔ جدید بسازید'} />
            ) : (
              <>
                <SectionHeader icon="calendar-outline" title="در انتظار برگزاری" subtitle={`${toFa(pending.length)} جلسه`} />
                {pending.length === 0 ? <T size={13} color={theme.muted} style={{ marginBottom: 6 }}>جلسهٔ برگزارنشده‌ای نیست.</T> : pending.map((m) => <MeetingCard key={m.id} m={m} />)}
                {doneList.length > 0 && (
                  <>
                    <SectionHeader icon="checkmark-done-outline" title="برگزارشده" subtitle={`${toFa(doneList.length)} جلسه`} />
                    {doneList.map((m) => <MeetingCard key={m.id} m={m} />)}
                  </>
                )}
              </>
            )}
          </ScrollView>
          <FAB onPress={() => { setForm({ id: '', parent: '', student: '', className: data.classes[0]?.name || '', scope: 'student', date: todayKey, time: '', topic: '', done: false }); setOpen(true); }} />
        </>
      )}

      <Sheet visible={open} onClose={() => setOpen(false)} title={form.id ? 'ویرایش جلسه' : 'جلسهٔ جدید'}>
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>نوع جلسه</T>
        <SelectRow options={[{ label: 'فردی (یک دانش‌آموز)', value: 'student' }, { label: 'کلاسی (اولیای یک کلاس)', value: 'class' }]} value={form.scope} onChange={(v) => setForm({ ...form, scope: v as any })} />
        {form.scope === 'student' ? (
          <>
            {allStudents.length > 0 && (
              <Dropdown
                title="انتخاب دانش‌آموز"
                placeholder="انتخاب از فهرست دانش‌آموزان (اختیاری)"
                options={allStudents.map((s) => ({ label: `${s.name} — ${s.className}`, value: s.id }))}
                value={allStudents.find((s) => s.name === form.student)?.id || ''}
                onChange={(id) => {
                  const s = allStudents.find((x) => x.id === id);
                  if (s) setForm({ ...form, student: s.name, className: s.className });
                }}
              />
            )}
            <Field label="نام ولی" value={form.parent} onChangeText={(t) => setForm({ ...form, parent: t })} placeholder="خانواده ..." />
            <Field label="نام دانش‌آموز" value={form.student} onChangeText={(t) => setForm({ ...form, student: t })} />
          </>
        ) : (
          <>
            <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>کلاس</T>
            <SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.name }))} value={form.className || ''} onChange={(v) => setForm({ ...form, className: v })} />
          </>
        )}
        <Field label="موضوع" value={form.topic} onChangeText={(t) => setForm({ ...form, topic: t })} placeholder="پیشرفت تحصیلی" multiline />
        <Row gap={12}>
          <View style={{ flex: 1.4 }}><DateField label="تاریخ" value={form.date} onChange={(k) => setForm({ ...form, date: k })} /></View>
          <View style={{ flex: 1 }}><TimeField label="ساعت" value={form.time} onChange={(t) => setForm({ ...form, time: t })} /></View>
        </Row>
        <Button label="ذخیره" icon="save-outline" onPress={save} />
      </Sheet>

      <VoiceNoteSheet
        visible={!!audioFor}
        studentName={audioFor ? nameOf(audioFor) : ''}
        onClose={() => setAudioFor(null)}
        onSave={({ uri, durationSec, title }) => {
          if (!audioFor) return;
          const [y, m, d] = todayJalali();
          addAudio(audioFor.id, { id: uid(), studentName: nameOf(audioFor), date: jalaliKey(y, m, d), uri, durationSec, title });
          setExpanded(audioFor.id);
          setAudioFor(null);
        }}
      />
    </View>
  );
}
