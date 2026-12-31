import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { inkOn } from '../lib/theme';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SectionHeader, SearchField } from '../components/ui';
import { DateField } from '../components/Fields';
import { useStore, uid, CouncilSession, PERSONNEL_ROLES, roleMeta } from '../lib/store';
import { toFa, todayJalali, jalaliKey, todayKeyJ } from '../lib/persian';
import { shareText } from '../lib/share';
import { exportPdfDoc, type PdfExportMode } from '../lib/reportPdf';
import { minutesDoc } from '../lib/reportDocs';
import { useHaptics } from '../components/motion';

type SessionDraft = { id?: string; title: string; date: string; agenda: string; attendees: string; absentees: string; decisions: string };

const emptyDraft = (): SessionDraft => ({ title: '', date: todayKeyJ(), agenda: '', attendees: '', absentees: '', decisions: '' });

export function CouncilDetail({ councilId, onBack }: { councilId: string; onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const haptics = useHaptics();
  const council = data.councils.find((c) => c.id === councilId)!;

  const [draft, setDraft] = useState<SessionDraft | null>(null);
  const [membersOpen, setMembersOpen] = useState(false);
  const [pickStudents, setPickStudents] = useState(false);
  const [gradeTab, setGradeTab] = useState<string>('');
  const [q, setQ] = useState('');
  const [shareOpen, setShareOpen] = useState<string | null>(null);
  const [note, setNote] = useState('');

  // ---------- اعضا ----------
  const memberIds = council.memberIds || [];
  const studentMemberIds = council.studentMemberIds || [];
  const memberSource = council.memberSource || 'both';

  const personnelList = data.teachers;
  const studentList = useMemo(
    () => data.classes.flatMap((c) => c.students.map((s) => ({ ...s, className: c.name, grade: c.grade || 'سایر' }))),
    [data.classes],
  );
  const grades = useMemo(() => Array.from(new Set(studentList.map((s) => s.grade))), [studentList]);

  const toggleMember = (id: string) => {
    const next = memberIds.includes(id) ? memberIds.filter((x) => x !== id) : [...memberIds, id];
    update((d) => ({ ...d, councils: d.councils.map((c) => (c.id === councilId ? { ...c, memberIds: next } : c)) }));
  };
  const toggleStudent = (id: string) => {
    const next = studentMemberIds.includes(id) ? studentMemberIds.filter((x) => x !== id) : [...studentMemberIds, id];
    update((d) => ({ ...d, councils: d.councils.map((c) => (c.id === councilId ? { ...c, studentMemberIds: next } : c)) }));
  };

  const memberNames = [
    ...memberIds.map((id) => personnelList.find((t) => t.id === id)?.name).filter(Boolean) as string[],
    ...studentMemberIds.map((id) => {
      const st = studentList.find((s) => s.id === id);
      return st ? `${st.name} (${st.className})` : '';
    }).filter(Boolean) as string[],
  ];

  // ---------- صورتجلسه ----------
  const openNew = () => { setDraft(emptyDraft()); setNote(''); };
  const openEdit = (s: CouncilSession) => {
    setDraft({
      id: s.id, title: s.title, date: s.date, agenda: s.agenda, attendees: s.attendees,
      absentees: s.absentees, decisions: s.decisions.map((d) => d.text).join('\n'),
    });
    setNote('');
  };

  const save = () => {
    if (!draft || !draft.title.trim()) return;
    haptics('success');
    const session: CouncilSession = {
      id: draft.id || uid(),
      title: draft.title.trim(),
      date: draft.date,
      agenda: draft.agenda,
      attendees: draft.attendees,
      absentees: draft.absentees,
      decisions: draft.decisions.split('\n').map((s) => s.trim()).filter(Boolean).map((text) => ({ id: uid(), text })),
    };
    update((d) => ({
      ...d,
      councils: d.councils.map((c) => {
        if (c.id !== councilId) return c;
        const exists = c.sessions.some((s) => s.id === session.id);
        return { ...c, sessions: exists ? c.sessions.map((s) => (s.id === session.id ? session : s)) : [session, ...c.sessions] };
      }),
    }));
    setDraft(null);
  };

  const remove = (sid: string) =>
    update((d) => ({ ...d, councils: d.councils.map((c) => (c.id === councilId ? { ...c, sessions: c.sessions.filter((s) => s.id !== sid) } : c)) }));

  /** متن آمادهٔ اشتراک‌گذاری صورت‌جلسه */
  const sessionText = (s: CouncilSession) => {
    const lines = [
      `صورتجلسهٔ ${council.name}`,
      `عنوان: ${s.title}`,
      s.date ? `تاریخ: ${toFa(s.date)}` : '',
      memberNames.length ? `اعضای شورا: ${memberNames.join('، ')}` : '',
      s.agenda ? `دستور جلسه: ${s.agenda}` : '',
      s.attendees ? `حاضران: ${s.attendees}` : '',
      s.absentees ? `غایبان: ${s.absentees}` : '',
      s.decisions.length ? `مصوبات:\n${s.decisions.map((d, i) => `${toFa(i + 1)}. ${d.text}`).join('\n')}` : '',
      '',
      'مدیریار — دستیار مدیر مدرسه',
    ].filter(Boolean);
    return lines.join('\n');
  };

  /** PDF/چاپ صورت‌جلسه — ابتدا فایل در حافظهٔ دستگاه ذخیره می‌شود */
  const [pdfBusy, setPdfBusy] = useState<string | null>(null);
  const doPdf = async (s: CouncilSession, mode: PdfExportMode) => {
    if (pdfBusy) return;
    setPdfBusy(s.id);
    const doc = minutesDoc(council.name, s, {
      info: { school: data.profile.school, manager: data.profile.manager, academicYear: data.academicYear },
      members: memberNames,
    });
    const res = await exportPdfDoc(doc, `soorat-jalase-${council.name}-${s.date || s.id}`, mode, {
      brand: data.profile.school || 'مدیریار',
    });
    setPdfBusy(null);
    haptics(res === 'failed' ? 'warning' : 'success');
    setNote(
      res === 'saved'
        ? 'صورت‌جلسه به PDF تبدیل و در حافظهٔ دستگاه ذخیره شد.'
        : res === 'printed'
          ? 'صورت‌جلسه به PDF تبدیل شد و پنجرهٔ چاپ باز شد.'
          : res === 'shared'
            ? 'PDF صورت‌جلسه آمادهٔ اشتراک‌گذاری است.'
            : 'ساخت PDF ممکن نشد؛ متن آمادهٔ اشتراک همچنان در دسترس است.',
    );
  };

  const doShare = async (s: CouncilSession) => {
    const text = sessionText(s);
    const res = await shareText(`صورتجلسه ${council.name}`, text);
    haptics(res === 'failed' ? 'warning' : 'success');
    setShareOpen(res === 'copied' ? s.id : null);
    setNote(res === 'shared' ? 'پنجرهٔ اشتراک‌گذاری باز شد.' : res === 'copied' ? 'متن کپی شد — می‌توانید در شبکه‌های اجتماعی بچسبانید.' : 'اشتراک‌گذاری در این دستگاه پشتیبانی نمی‌شود؛ متن را از کادر زیر کپی کنید.');
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title={council.name} subtitle="اعضا، صورتجلسات و مصوبات" onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {/* ---------- اعضای شورا ---------- */}
        <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft, borderColor: theme.primary + '30' }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Row gap={10} style={{ flex: 1 }}>
              <Ionicons name="people-circle-outline" size={22} color={theme.primary} />
              <View style={{ flex: 1 }}>
                <T weight="700" color={theme.primary}>اعضای شورا</T>
                <T size={12} color={theme.subtext}>
                  {memberNames.length ? `${toFa(memberNames.length)} عضو انتخاب‌شده` : 'هنوز عضوی اضافه نشده'}
                </T>
              </View>
            </Row>
            <Pressable onPress={() => { setPickStudents(memberSource === 'students'); setMembersOpen(true); }} hitSlop={8} style={{ backgroundColor: theme.primary, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row-reverse', alignItems: 'center', gap: 5 }}>
              <Ionicons name="person-add" size={14} color="#fff" />
              <T size={11.5} weight="800" color="#fff">افزودن عضو</T>
            </Pressable>
          </Row>

          {memberNames.length > 0 && (
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 10 }}>
              {memberNames.map((n, i) => (
                <View key={`${n}-${i}`} style={{ backgroundColor: theme.card, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: theme.primary + '33' }}>
                  <T size={11.5} weight="600" color={theme.primary}>{n}</T>
                </View>
              ))}
            </Row>
          )}
        </Card>

        {!!note && (
          <Card style={{ marginBottom: 10, backgroundColor: theme.primarySoft }}>
            <Row gap={8}><Ionicons name="information-circle-outline" size={18} color={theme.primary} /><T size={12} color={theme.primary} style={{ flex: 1 }}>{note}</T></Row>
          </Card>
        )}

        <SectionHeader icon="reader-outline" title="صورتجلسات" subtitle={`${toFa(council.sessions.length)} جلسه ثبت‌شده`} />
        {council.sessions.length === 0 ? (
          <EmptyState icon="reader-outline" title="صورتجلسه‌ای ثبت نشده" subtitle="با دکمه + اولین صورتجلسه را ثبت کنید" />
        ) : council.sessions.map((s) => (
          <Card key={s.id} style={{ marginBottom: 12 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <View style={{ flex: 1 }}>
                <T weight="800" size={16}>{s.title}</T>
                {!!s.date && <T size={12} color={theme.muted}>تاریخ: {toFa(s.date)}</T>}
              </View>
              <Row gap={12}>
                <Pressable onPress={() => openEdit(s)} hitSlop={8} accessibilityLabel="ویرایش صورتجلسه">
                  <Ionicons name="create-outline" size={19} color={theme.accent} />
                </Pressable>
                <Pressable onPress={() => doPdf(s, 'save')} hitSlop={8} accessibilityLabel="ذخیرهٔ صورت‌جلسه به PDF" accessibilityHint="PDF در حافظهٔ دستگاه ذخیره می‌شود">
                  <Ionicons name={pdfBusy === s.id ? 'hourglass-outline' : 'document-text-outline'} size={19} color={theme.accent} />
                </Pressable>
                <Pressable onPress={() => doPdf(s, 'print')} hitSlop={8} accessibilityLabel="چاپ صورت‌جلسه">
                  <Ionicons name="print-outline" size={19} color={theme.accent} />
                </Pressable>
                <Pressable onPress={() => doShare(s)} hitSlop={8} accessibilityLabel="اشتراک‌گذاری متنی">
                  <Ionicons name="share-social-outline" size={19} color={theme.primary} />
                </Pressable>
                <Pressable onPress={() => remove(s.id)} hitSlop={8} accessibilityLabel="حذف">
                  <Ionicons name="trash-outline" size={19} color={theme.danger} />
                </Pressable>
              </Row>
            </Row>
            {!!s.agenda && <Row gap={6} style={{ marginBottom: 8, alignItems: 'flex-start' }}><Ionicons name="list-outline" size={15} color={theme.muted} style={{ marginTop: 2 }} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>دستورجلسه: {s.agenda}</T></Row>}
            {!!s.attendees && <Row gap={6} style={{ marginBottom: 6, alignItems: 'flex-start' }}><Ionicons name="checkmark-circle-outline" size={15} color={theme.success} style={{ marginTop: 2 }} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>حاضران: {s.attendees}</T></Row>}
            {!!s.absentees && <Row gap={6} style={{ marginBottom: 8, alignItems: 'flex-start' }}><Ionicons name="close-circle-outline" size={15} color={theme.danger} style={{ marginTop: 2 }} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>غایبان: {s.absentees}</T></Row>}
            {s.decisions.length > 0 && <T size={12} weight="700" color={theme.muted} style={{ marginBottom: 6 }}>مصوبات:</T>}
            {s.decisions.map((d, i) => (
              <Row key={d.id} gap={8} style={{ marginBottom: 6, alignItems: 'flex-start' }}>
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}><T size={11.5} weight="700" color={theme.primary}>{toFa(i + 1)}</T></View>
                <T size={14} style={{ flex: 1 }} color={theme.subtext}>{d.text}</T>
              </Row>
            ))}

            {shareOpen === s.id && (
              <View style={{ marginTop: 10, backgroundColor: theme.cardAlt, borderRadius: 12, padding: 10 }}>
                <T size={11.5} color={theme.muted} style={{ marginBottom: 6 }}>متن آمادهٔ اشتراک‌گذاری (برای کپی انتخاب کنید):</T>
                <T size={12} selectable style={{ lineHeight: 22 }}>{sessionText(s)}</T>
              </View>
            )}
          </Card>
        ))}

      </ScrollView>

      <FAB onPress={openNew} />

      {/* ---------- شیت ثبت/ویرایش صورتجلسه ---------- */}
      <Sheet visible={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'ویرایش صورتجلسه' : 'صورتجلسهٔ جدید'}>
        <Field label="عنوان جلسه" value={draft?.title || ''} onChangeText={(t) => setDraft({ ...(draft as SessionDraft), title: t })} placeholder="جلسه شماره ۱" />
        <DateField label="تاریخ" value={draft?.date || ''} onChange={(k) => setDraft({ ...(draft as SessionDraft), date: k })} />
        <Field label="دستور جلسه" value={draft?.agenda || ''} onChangeText={(t) => setDraft({ ...(draft as SessionDraft), agenda: t })} placeholder="موضوعات مطرح‌شده در جلسه" multiline />
        <Row gap={10}>
          <View style={{ flex: 1 }}>
            <Field label="حاضران" value={draft?.attendees || ''} onChangeText={(t) => setDraft({ ...(draft as SessionDraft), attendees: t })} placeholder="اعضای حاضر" multiline />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="غایبان" value={draft?.absentees || ''} onChangeText={(t) => setDraft({ ...(draft as SessionDraft), absentees: t })} placeholder="اعضای غایب" multiline />
          </View>
        </Row>
        <Field label="مصوبات (هر مورد در یک خط)" value={draft?.decisions || ''} onChangeText={(t) => setDraft({ ...(draft as SessionDraft), decisions: t })} placeholder={'مصوبه اول\nمصوبه دوم'} multiline />
        {memberNames.length > 0 && (
          <Button
            label="پرکردن حاضران با اعضای شورا"
            icon="people-outline"
            variant="soft"
            style={{ marginBottom: 10 }}
            onPress={() => setDraft({ ...(draft as SessionDraft), attendees: memberNames.join('، ') })}
          />
        )}
        <Button label={draft?.id ? 'ذخیرهٔ تغییرات' : 'ثبت صورتجلسه'} icon="save-outline" onPress={save} />
        {draft?.id ? <Button label="اشتراک‌گذاری متنی" icon="share-social-outline" variant="ghost" style={{ marginTop: 8 }} onPress={() => { const s = council.sessions.find((x) => x.id === draft.id); if (s) doShare(s); }} /> : null}
      </Sheet>

      {/* ---------- انتخاب اعضا ---------- */}
      <Sheet
        visible={membersOpen}
        onClose={() => setMembersOpen(false)}
        title={pickStudents ? 'افزودن عضو از دانش‌آموزان' : 'افزودن عضو از پرسنل'}
      >
        {memberSource === 'both' && (
          <Row gap={8} style={{ marginBottom: 12 }}>
            <Pressable onPress={() => setPickStudents(false)} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: !pickStudents ? theme.primary : theme.cardAlt }}>
              <T size={12.5} weight="700" color={!pickStudents ? inkOn(theme.primary) : theme.subtext}>پرسنل</T>
            </Pressable>
            <Pressable onPress={() => setPickStudents(true)} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: pickStudents ? theme.primary : theme.cardAlt }}>
              <T size={12.5} weight="700" color={pickStudents ? inkOn(theme.primary) : theme.subtext}>دانش‌آموزان</T>
            </Pressable>
          </Row>
        )}

        {!pickStudents ? (
          <>
            <SearchField value={q} onChangeText={setQ} placeholder="جستجوی نام پرسنل" />
            <ScrollView style={{ maxHeight: 380 }}>
              {personnelList
                .filter((t) => !q.trim() || t.name.includes(q.trim()))
                .map((t) => {
                  const on = memberIds.includes(t.id);
                  return (
                    <Pressable key={t.id} onPress={() => toggleMember(t.id)} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}>
                      <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: on ? theme.primary : theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={on ? 'checkmark' : 'add'} size={15} color={on ? inkOn(theme.primary) : theme.muted} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={13.5} weight="700">{t.name}</T>
                        <T size={11.5} color={theme.muted}>{roleMeta(t.role).label}{t.subject ? ` • ${t.subject}` : ''}</T>
                      </View>
                    </Pressable>
                  );
                })}
              {personnelList.length === 0 && <T size={12} color={theme.muted} style={{ padding: 10 }}>پرسنلی ثبت نشده است.</T>}
            </ScrollView>
          </>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
              {[''].concat(grades).map((g) => (
                <Pressable key={g || 'all'} onPress={() => setGradeTab(g)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: gradeTab === g ? theme.accent : theme.cardAlt }}>
                  <T size={11.5} weight="700" color={gradeTab === g ? inkOn(theme.accent) : theme.subtext}>{g ? `پایه ${g}` : 'همه'}</T>
                </Pressable>
              ))}
            </ScrollView>
            <ScrollView style={{ maxHeight: 380 }}>
              {studentList
                .filter((s) => !gradeTab || s.grade === gradeTab)
                .map((s) => {
                  const on = studentMemberIds.includes(s.id);
                  return (
                    <Pressable key={s.id} onPress={() => toggleStudent(s.id)} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}>
                      <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: on ? theme.accent : theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={on ? 'checkmark' : 'add'} size={15} color={on ? inkOn(theme.primary) : theme.muted} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={13.5} weight="700">{s.name}</T>
                        <T size={11.5} color={theme.muted}>{s.className} • پایه {s.grade}</T>
                      </View>
                    </Pressable>
                  );
                })}
              {studentList.length === 0 && <T size={12} color={theme.muted} style={{ padding: 10 }}>دانش‌آموزی ثبت نشده است.</T>}
            </ScrollView>
          </>
        )}

        <Button label="پایان" icon="checkmark" style={{ marginTop: 12 }} onPress={() => setMembersOpen(false)} />
      </Sheet>
    </View>
  );
}
