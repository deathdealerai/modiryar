import React, { useState, useMemo } from 'react';
import { View, ScrollView, Pressable, Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SelectRow } from '../components/ui';
import { useStore, uid, Student, Teacher, StudentRecord, StudentRecordType, RECORD_META, PERSONNEL_ROLES, PersonnelRole, roleMeta } from '../lib/store';
import { toFa, todayJalali, jalaliKey } from '../lib/persian';
import { parseStudents, pickTextFile, canPickFile } from '../lib/csv';

function openSms(phone: string, body?: string) {
  const sep = Platform.OS === 'ios' ? '&' : '?';
  const url = `sms:${phone}${body ? `${sep}body=${encodeURIComponent(body)}` : ''}`;
  Linking.openURL(url).catch(() => {});
}

export function People({ onBack, navigate, embedded = false, initialTab }: { onBack?: () => void; navigate: (s: string) => void; embedded?: boolean; initialTab?: 'students' | 'teachers' }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const [tab, setTab] = useState<'students' | 'teachers'>(initialTab || 'students');
  React.useEffect(() => { if (initialTab) setTab(initialTab); }, [initialTab]);
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '');

  // sheets
  const [sOpen, setSOpen] = useState(false);
  const [sForm, setSForm] = useState<Student>({ id: '', name: '', parentPhone: '', nationalId: '' });
  const [cOpen, setCOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cGrade, setCGrade] = useState('');
  const [tOpen, setTOpen] = useState(false);
  const [tForm, setTForm] = useState<Teacher>({ id: '', name: '', subject: '', phone: '', role: 'teacher', nationalId: '', personnelCode: '', fatherName: '', birthDate: '' });
  const [iOpen, setIOpen] = useState(false);
  const [iText, setIText] = useState('');
  // student detail + rep confirm + record add
  const [detail, setDetail] = useState<Student | null>(null);
  const [repConfirm, setRepConfirm] = useState<Student | null>(null);
  const [recAdd, setRecAdd] = useState<StudentRecordType | null>(null);
  const [recNote, setRecNote] = useState('');

  const cls = data.classes.find((c) => c.id === classId);

  const liveDetail = useMemo(() => {
    if (!detail || !cls) return detail;
    return cls.students.find((s) => s.id === detail.id) || detail;
  }, [detail, cls]);

  // attendance-derived stats per student
  const attStats = (studentId: string) => {
    let absence = 0, late = 0;
    Object.values(data.attendance).forEach((day) => {
      const st = day[classId]?.[studentId];
      if (st === 'absent') absence++;
      if (st === 'late') late++;
    });
    return { absence, late };
  };

  // ---- students ----
  const saveStudent = () => {
    if (!sForm.name.trim()) return;
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: sForm.id ? c.students.map((s) => s.id === sForm.id ? { ...s, ...sForm } : s) : [...c.students, { ...sForm, id: uid() }] }) }));
    setSOpen(false);
  };
  const removeStudent = (id: string) => update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.filter((s) => s.id !== id) }) }));

  const setRep = (student: Student, value: boolean) => {
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.map((s) => s.id === student.id ? { ...s, isRep: value } : s) }) }));
    setRepConfirm(null);
  };

  const addRecord = (student: Student, type: StudentRecordType, note: string) => {
    const [y, m, dd] = todayJalali();
    const rec: StudentRecord = { id: uid(), type, date: jalaliKey(y, m, dd), note: note.trim() || undefined };
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.map((s) => s.id === student.id ? { ...s, records: [rec, ...(s.records || [])] } : s) }) }));
    setRecAdd(null); setRecNote('');
  };
  const removeRecord = (student: Student, recId: string) => {
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.map((s) => s.id === student.id ? { ...s, records: (s.records || []).filter((r) => r.id !== recId) } : s) }) }));
  };

  // ---- class ----
  const saveClass = () => {
    if (!cName.trim()) return;
    const id = uid();
    update((d) => ({ ...d, classes: [...d.classes, { id, name: cName, grade: cGrade, students: [] }] }));
    setClassId(id); setCName(''); setCGrade(''); setCOpen(false);
  };
  const removeClass = (id: string) => update((d) => ({ ...d, classes: d.classes.filter((c) => c.id !== id) }));

  // ---- teacher ----
  const saveTeacher = () => {
    if (!tForm.name.trim()) return;
    update((d) => ({ ...d, teachers: tForm.id ? d.teachers.map((t) => t.id === tForm.id ? tForm : t) : [...d.teachers, { ...tForm, id: uid() }] }));
    setTOpen(false);
  };
  const removeTeacher = (id: string) => update((d) => ({ ...d, teachers: d.teachers.filter((t) => t.id !== id) }));

  // ---- import ----
  const doPickFile = async () => { const txt = await pickTextFile(); if (txt != null) setIText(txt); };
  const doImport = () => {
    const parsed = parseStudents(iText);
    if (parsed.length === 0) return;
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: [...c.students, ...parsed.map((p) => ({ id: uid(), name: p.name, parentPhone: p.parentPhone, nationalId: p.nationalId }))] }) }));
    setIText(''); setIOpen(false);
  };
  const importCount = parseStudents(iText).length;

  const reps = cls ? cls.students.filter((s) => s.isRep) : [];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {!embedded && <Header title="دانش‌آموزان و پرسنل" subtitle="افزودن، ویرایش، سوابق و نماینده" onBack={onBack} />}
      {!embedded && <View style={{ paddingHorizontal: 16, paddingTop: 12, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Row gap={8} style={{ backgroundColor: theme.card, borderRadius: 14, padding: 5, borderWidth: 1, borderColor: theme.border }}>
          {([['students', 'دانش‌آموزان', 'people-outline'], ['teachers', 'پرسنل', 'id-card-outline']] as const).map(([k, lbl, ic]) => {
            const active = tab === k;
            return (
              <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 11, borderRadius: 10, backgroundColor: active ? theme.primary : 'transparent', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Ionicons name={ic as any} size={18} color={active ? '#fff' : theme.muted} />
                <T weight="700" size={14} color={active ? '#fff' : theme.subtext}>{lbl}</T>
              </Pressable>
            );
          })}
        </Row>
      </View>}

      {tab === 'students' ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
          <Row gap={8} style={{ marginBottom: 6 }}>
            <View style={{ flex: 1 }}><SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.id }))} value={classId} onChange={setClassId} /></View>
          </Row>
          <Row gap={8} style={{ marginBottom: 12 }}>
            <Pressable onPress={() => { setCName(''); setCGrade(''); setCOpen(true); }} style={{ flex: 1, backgroundColor: theme.primarySoft, paddingVertical: 11, borderRadius: 12, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 6 }}><Ionicons name="add" size={18} color={theme.primary} /><T weight="700" color={theme.primary} size={13}>کلاس جدید</T></Pressable>
            <Pressable onPress={() => { setIText(''); setIOpen(true); }} style={{ flex: 1, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, paddingVertical: 11, borderRadius: 12, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 6 }}><Ionicons name="cloud-upload-outline" size={18} color={theme.subtext} /><T weight="700" color={theme.subtext} size={13}>ورود از اکسل/سیدا</T></Pressable>
          </Row>

          {/* class stats card */}
          {cls && (
            <Card style={{ marginBottom: 12 }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                <Row gap={10}><View style={{ width: 44, height: 44, borderRadius: 13, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="easel-outline" size={22} color={theme.primary} /></View><View><T weight="800" size={16}>{cls.name}</T><T size={12} color={theme.muted}>{cls.grade ? `پایه ${cls.grade}` : 'کلاس'}</T></View></Row>
                {data.classes.length > 1 && <Pressable onPress={() => removeClass(classId)} hitSlop={6}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>}
              </Row>
              <Row gap={8}>
                <StatBox theme={theme} label="دانش‌آموز" value={cls.students.length} color={theme.primary} />
                <StatBox theme={theme} label="نماینده" value={reps.length} color={theme.success} />
                <StatBox theme={theme} label="دارای شماره" value={cls.students.filter((s) => s.parentPhone).length} color={theme.accent} />
              </Row>
            </Card>
          )}

          {!cls || cls.students.length === 0 ? <EmptyState icon="person-add-outline" title="دانش‌آموزی ثبت نشده" subtitle="با دکمه + یا ورود از اکسل اضافه کنید" /> : (
            <>
              <T size={12} color={theme.muted} style={{ marginBottom: 8 }}>برای مشاهده سوابق روی نام بزنید • برای تعیین نماینده ۳ ثانیه نگه دارید</T>
              {cls.students.map((st, i) => {
                const s = attStats(st.id);
                return (
                  <Pressable key={st.id} onPress={() => setDetail(st)} onLongPress={() => setRepConfirm(st)} delayLongPress={3000}>
                    <Card style={{ marginBottom: 10 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Row gap={10} style={{ flex: 1 }}>
                          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}><T size={13} weight="700" color={theme.subtext}>{toFa(i + 1)}</T></View>
                          <View style={{ flex: 1 }}>
                            <Row gap={6}><T weight="600">{st.name}</T>{st.isRep && <View style={{ backgroundColor: theme.success + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}><T size={11} weight="700" color={theme.success}>نماینده</T></View>}</Row>
                            <T size={12} color={theme.muted}>{st.parentPhone ? toFa(st.parentPhone) : 'بدون شماره'}{(s.absence || s.late) ? ` • غیبت ${toFa(s.absence)} • تأخیر ${toFa(s.late)}` : ''}</T>
                          </View>
                        </Row>
                        <Row gap={12}>
                          <Pressable accessibilityLabel="ویرایش دانش‌آموز" onPress={() => { setSForm(st); setSOpen(true); }} hitSlop={6}><Ionicons name="create-outline" size={19} color={theme.accent} /></Pressable>
                          <Pressable accessibilityLabel="حذف دانش‌آموز" onPress={() => removeStudent(st.id)} hitSlop={6}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
                        </Row>
                      </Row>
                    </Card>
                  </Pressable>
                );
              })}
            </>
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
          <Card style={{ marginBottom: 12, padding: 14, borderRadius: 18 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <T size={13} weight="800">پرسنل مدرسه</T>
              <T size={11} color={theme.muted}>{toFa(String(data.teachers.length))} نفر</T>
            </Row>
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 8 }}>
              {PERSONNEL_ROLES.map((r) => {
                const n = data.teachers.filter((t) => (t.role || 'teacher') === r.key).length;
                if (!n) return null;
                return (
                  <View key={r.key} style={{ backgroundColor: theme.primarySoft, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4 }}>
                    <T size={10.5} weight="700" color={theme.primary}>{r.label} {toFa(String(n))}</T>
                  </View>
                );
              })}
            </Row>
          </Card>

          <T size={12} color={theme.muted} style={{ marginBottom: 10 }}>برای تماس/پیامک روی نام هر نفر بزنید · با آیکون مداد ویرایش کنید</T>

          {data.teachers.length === 0 ? (
            <EmptyState icon="id-card-outline" title="پرسنلی ثبت نشده" subtitle="با دکمه + پرسنل اضافه کنید و نقش و شمارهٔ تماس هر نفر را تعیین کنید." />
          ) : PERSONNEL_ROLES.map((role) => {
            const list = data.teachers.filter((t) => (t.role || 'teacher') === role.key);
            if (!list.length) return null;
            return (
              <View key={role.key} style={{ marginBottom: 6 }}>
                <Row gap={6} style={{ alignItems: 'center', marginBottom: 8, marginTop: 4 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={role.icon as any} size={14} color={theme.primary} />
                  </View>
                  <T size={13} weight="800" color={theme.subtext}>{role.label}</T>
                  <T size={11} color={theme.muted}>({toFa(String(list.length))})</T>
                </Row>
                {list.map((t) => (
                  <Pressable key={t.id} onPress={() => (t.phone ? openSms(t.phone) : (setTForm(t), setTOpen(true)))}>
                    <Card style={{ marginBottom: 9 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Row gap={10} style={{ flex: 1 }}>
                          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name={role.icon as any} size={19} color={theme.primary} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <T weight="700">{t.name}</T>
                            <T size={12} color={theme.muted} numberOfLines={1}>
                              {role.label}{t.subject ? ` • ${t.subject}` : ''}{t.phone ? ` • ${toFa(t.phone)}` : ''}
                            </T>
                            {(t.personnelCode || t.nationalId || t.birthDate) ? (
                              <T size={10.5} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>
                                {t.personnelCode ? `کد پرسنلی ${toFa(t.personnelCode)}` : ''}
                                {t.nationalId ? `${t.personnelCode ? ' · ' : ''}کد ملی ${toFa(t.nationalId)}` : ''}
                                {t.birthDate ? `${(t.personnelCode || t.nationalId) ? ' · ' : ''}تولد ${toFa(t.birthDate)}` : ''}
                              </T>
                            ) : null}
                          </View>
                        </Row>
                        <Row gap={12}>
                          {t.phone ? <Pressable onPress={() => openSms(t.phone)} hitSlop={6}><Ionicons name="chatbubble-ellipses-outline" size={19} color={theme.primary} /></Pressable> : null}
                          <Pressable accessibilityLabel="ویرایش پرسنل" onPress={() => { setTForm(t); setTOpen(true); }} hitSlop={6}><Ionicons name="create-outline" size={19} color={theme.accent} /></Pressable>
                          <Pressable accessibilityLabel="حذف پرسنل" onPress={() => removeTeacher(t.id)} hitSlop={6}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
                        </Row>
                      </Row>
                    </Card>
                  </Pressable>
                ))}
              </View>
            );
          })}
        </ScrollView>
      )}

      <FAB
        bottom={104}
        onPress={() => { if (tab === 'students') { setSForm({ id: '', name: '', parentPhone: '', nationalId: '', birthDate: '' }); setSOpen(true); } else { setTForm({ id: '', name: '', subject: '', phone: '', role: 'teacher', nationalId: '', personnelCode: '', fatherName: '', birthDate: '' }); setTOpen(true); } }}
      />

      {/* student / teacher edit sheets */}
      <Sheet visible={sOpen} onClose={() => setSOpen(false)} title={sForm.id ? 'ویرایش دانش‌آموز' : 'دانش‌آموز جدید'}>
        <Field label="نام و نام خانوادگی" value={sForm.name} onChangeText={(t) => setSForm({ ...sForm, name: t })} />
        <Field label="شماره تماس اولیا" value={sForm.parentPhone || ''} onChangeText={(t) => setSForm({ ...sForm, parentPhone: t })} placeholder="09120000000" keyboardType="phone-pad" />
        <Field label="کد ملی (اختیاری)" value={sForm.nationalId || ''} onChangeText={(t) => setSForm({ ...sForm, nationalId: t })} keyboardType="number-pad" />
        <Field label="تاریخ تولد (شمسی، اختیاری)" value={sForm.birthDate || ''} onChangeText={(t) => setSForm({ ...sForm, birthDate: t })} placeholder="1390-02-15" />
        <Button label="ذخیره" icon="save-outline" onPress={saveStudent} />
      </Sheet>

      <Sheet visible={cOpen} onClose={() => setCOpen(false)} title="کلاس جدید">
        <Field label="نام کلاس" value={cName} onChangeText={setCName} placeholder="۷ٰ١ الف" />
        <Field label="پایه (اختیاری)" value={cGrade} onChangeText={setCGrade} placeholder="هفتم" />
        <Button label="افزودن کلاس" icon="add" onPress={saveClass} />
      </Sheet>

      <Sheet visible={tOpen} onClose={() => setTOpen(false)} title={tForm.id ? 'ویرایش پرسنل' : 'پرسنل جدید'}>
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>نقش در مدرسه</T>
        <SelectRow
          options={PERSONNEL_ROLES.map((r) => ({ label: r.label, value: r.key }))}
          value={tForm.role || 'teacher'}
          onChange={(v) => setTForm({ ...tForm, role: v as PersonnelRole })}
        />
        <T size={11} color={theme.muted} style={{ marginTop: -6, marginBottom: 12 }}>
          نقش فعلی: {roleMeta(tForm.role).label}
        </T>

        <Field label="نام و نام خانوادگی" value={tForm.name} onChangeText={(t) => setTForm({ ...tForm, name: t })} placeholder="مثلاً خانم موسوی" />
        <Row gap={10}>
          <View style={{ flex: 1 }}><Field label="کد ملی" value={tForm.nationalId || ''} onChangeText={(t) => setTForm({ ...tForm, nationalId: t })} placeholder="0012345678" keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="کد پرسنلی" value={tForm.personnelCode || ''} onChangeText={(t) => setTForm({ ...tForm, personnelCode: t })} placeholder="12345678" keyboardType="number-pad" /></View>
        </Row>
        <Row gap={10}>
          <View style={{ flex: 1 }}><Field label="نام پدر" value={tForm.fatherName || ''} onChangeText={(t) => setTForm({ ...tForm, fatherName: t })} placeholder="مثلاً حسن" /></View>
          <View style={{ flex: 1 }}><Field label="تاریخ تولد (شمسی)" value={tForm.birthDate || ''} onChangeText={(t) => setTForm({ ...tForm, birthDate: t })} placeholder="1360-05-12" /></View>
        </Row>
        <Field label="درس تخصصی" value={tForm.subject} onChangeText={(t) => setTForm({ ...tForm, subject: t })} placeholder="مثلاً ریاضی (برای مدیر و معاونین اختیاری)" />
        <Field label="شمارهٔ تماس" value={tForm.phone} onChangeText={(t) => setTForm({ ...tForm, phone: t })} placeholder="09130000000" keyboardType="phone-pad" />
        <T size={11} color={theme.muted} style={{ marginBottom: 10, lineHeight: 18 }}>
          تاریخ تولد را شمسی و به شکل سال-ماه-روز وارد کنید تا در «برنامه‌های امروز» و پاپ‌آپ تولد نمایش داده شود.
        </T>
        <Button label="ذخیره" icon="save-outline" onPress={saveTeacher} />
      </Sheet>

      <Sheet visible={iOpen} onClose={() => setIOpen(false)} title="ورود گروهی از اکسل/سیدا">
        <T size={13} color={theme.subtext} style={{ marginBottom: 10, lineHeight: 22 }}>فایل اکسل سیدا را به CSV ذخیره کنید یا محتوای آن را کپی و در کادر زیر جای‌گذاری کنید. هر دانش‌آموز در یک خط؛ نام، شماره تماس و کد ملی به‌صورت خودکار تشخیص داده می‌شوند.</T>
        {canPickFile && <Button label="انتخاب فایل CSV" icon="document-attach-outline" variant="soft" onPress={doPickFile} style={{ marginBottom: 12 }} />}
        <Field label="متن داده‌ها" value={iText} onChangeText={setIText} placeholder={'علی رضایی,09120000000\nمحمد احمدی,09120000001'} multiline />
        <T size={12} color={theme.muted} style={{ marginBottom: 12 }}>به کلاس «{cls?.name}» افزوده می‌شود — {toFa(importCount)} ردیف شناسایی شد.</T>
        <Button label="افزودن به کلاس" icon="cloud-upload-outline" onPress={doImport} />
      </Sheet>

      {/* representative confirm */}
      <Sheet visible={!!repConfirm} onClose={() => setRepConfirm(null)} title="نماینده کلاس">
        {repConfirm && (
          <>
            <Card style={{ marginBottom: 14, backgroundColor: theme.cardAlt }}><Row gap={10}><Ionicons name="ribbon-outline" size={22} color={theme.primary} /><T style={{ flex: 1 }}>{repConfirm.isRep ? `«${repConfirm.name}» هم‌اکنون نماینده است. لغو انتخاب شود؟` : `«${repConfirm.name}» به عنوان نماینده کلاس انتخاب شود؟`}</T></Row></Card>
            <Row gap={10}>
              <View style={{ flex: 1 }}><Button label={repConfirm.isRep ? 'لغو نمایندگی' : 'تأیید نماینده'} icon={repConfirm.isRep ? 'close' : 'checkmark'} variant={repConfirm.isRep ? 'danger' : 'primary'} onPress={() => setRep(repConfirm, !repConfirm.isRep)} /></View>
              <View style={{ flex: 1 }}><Button label="انصراف" icon="arrow-undo-outline" variant="ghost" onPress={() => setRepConfirm(null)} /></View>
            </Row>
          </>
        )}
      </Sheet>

      {/* student detail / records */}
      <Sheet visible={!!liveDetail} onClose={() => setDetail(null)} title="پرونده دانش‌آموز">
        {liveDetail && (
          <>
            <Card style={{ marginBottom: 12 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={10} style={{ flex: 1 }}>
                  <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={24} color={theme.primary} /></View>
                  <View style={{ flex: 1 }}><Row gap={6}><T weight="800" size={16}>{liveDetail.name}</T>{liveDetail.isRep && <View style={{ backgroundColor: theme.success + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}><T size={11} weight="700" color={theme.success}>نماینده</T></View>}</Row><T size={12} color={theme.muted}>{liveDetail.parentPhone ? toFa(liveDetail.parentPhone) : 'بدون شماره تماس'}{liveDetail.birthDate ? ` · تولد ${toFa(liveDetail.birthDate)}` : ''}</T></View>
                </Row>
              </Row>
              {liveDetail.parentPhone && (
                <Button label="ارسال پیامک به اولیا" icon="chatbubble-ellipses-outline" variant="soft" style={{ marginTop: 12 }} onPress={() => openSms(liveDetail.parentPhone!)} />
              )}
            </Card>

            {/* attendance summary */}
            <Row gap={8} style={{ marginBottom: 12 }}>
              <StatBox theme={theme} label="غیبت (حضوروغیاب)" value={attStats(liveDetail.id).absence} color={theme.danger} />
              <StatBox theme={theme} label="تأخیر (حضوروغیاب)" value={attStats(liveDetail.id).late} color={theme.warning} />
            </Row>

            <T size={14} weight="800" style={{ marginBottom: 8 }}>ثبت سابقه جدید</T>
            <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {(Object.keys(RECORD_META) as StudentRecordType[]).map((k) => (
                <Pressable key={k} onPress={() => { setRecAdd(k); setRecNote(''); }} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9 }}>
                  <Ionicons name={RECORD_META[k].icon as any} size={16} color={theme.primary} />
                  <T size={13} weight="600" color={theme.subtext}>{RECORD_META[k].label}</T>
                </Pressable>
              ))}
            </View>

            <T size={14} weight="800" style={{ marginBottom: 8 }}>سوابق ثبت‌شده</T>
            {(liveDetail.records || []).length === 0 ? (
              <Card><Row gap={10}><Ionicons name="folder-open-outline" size={20} color={theme.muted} /><T color={theme.muted}>سابقه‌ای ثبت نشده است.</T></Row></Card>
            ) : (liveDetail.records || []).map((r) => (
              <Card key={r.id} style={{ marginBottom: 8 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={10} style={{ flex: 1 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={RECORD_META[r.type].icon as any} size={19} color={theme.primary} /></View>
                    <View style={{ flex: 1 }}><T weight="700">{RECORD_META[r.type].label}</T><T size={12} color={theme.muted}>{toFa(r.date)}{r.note ? ` • ${r.note}` : ''}</T></View>
                  </Row>
                  <Pressable onPress={() => removeRecord(liveDetail, r.id)} hitSlop={8}><Ionicons name="trash-outline" size={18} color={theme.danger} /></Pressable>
                </Row>
              </Card>
            ))}
          </>
        )}
      </Sheet>

      {/* add-record note sheet */}
      <Sheet visible={!!recAdd} onClose={() => setRecAdd(null)} title={recAdd ? RECORD_META[recAdd].label : ''}>
        <Field label="توضیحات (اختیاری)" value={recNote} onChangeText={setRecNote} placeholder="مثلاً علت یا جزئیات" multiline />
        <Button label="ثبت سابقه" icon="save-outline" onPress={() => { if (liveDetail && recAdd) addRecord(liveDetail, recAdd, recNote); }} />
      </Sheet>
    </View>
  );
}

function StatBox({ theme, label, value, color }: { theme: any; label: string; value: number; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: theme.cardAlt, borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}>
      <T weight="800" size={20} color={color}>{toFa(value)}</T>
      <T size={11} color={theme.muted} center style={{ marginTop: 2 }}>{label}</T>
    </View>
  );
}
