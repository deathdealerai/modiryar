import React, { useState, useMemo } from 'react';
import { View, ScrollView, FlatList, Pressable, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { GlassSurface } from '../components/kit/glass';
import { inkOn } from '../lib/theme';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SelectRow } from '../components/ui';
import { DateField } from '../components/Fields';
import { openExternalUrl } from '../lib/security/urls';
import { useStore, uid, Student, Teacher, StudentRecord, StudentRecordType, RECORD_META, PERSONNEL_ROLES, PersonnelRole, roleMeta, STUDENT_FLAGS, StudentFlags, DatedNote, SchoolClass } from '../lib/store';
import { toFa, todayJalali, jalaliKey, formatJalali } from '../lib/persian';
import { ParsedStudent, pickStudentsFile } from '../lib/csv';
import { parseStudentGrid, ROLE_LABEL, ColRole, classKey, SheetMeta } from '../lib/smartParse';
import { addClass, updateClass, renameClassReferences } from '../lib/domain/classes';
import { useUndo } from '../components/kit/snackbar';
import { useContact } from '../components/ContactSheet';
import { studentAttendanceHistory } from '../lib/domain/attendance';
import { mergeImportedStudents, mergeSummary, FIELD_LABEL, normalizePerson } from '../lib/domain/students';

export function People({ onBack, navigate, embedded = false, initialTab, initialClassId, focusStudentId }: { onBack?: () => void; navigate: (s: string) => void; embedded?: boolean; initialTab?: 'students' | 'teachers'; initialClassId?: string; focusStudentId?: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update, logEvent } = useStore();
  const { contentWidth } = useLayout();
  const undo = useUndo();
  const contact = useContact();
  const [tab, setTab] = useState<'students' | 'teachers'>(initialTab || 'students');
  React.useEffect(() => { if (initialTab) setTab(initialTab); }, [initialTab]);
  const [classId, setClassId] = useState(initialClassId || data.classes[0]?.id || '');
  // آمدن از جست‌وجوی سراسری: همان کلاس انتخاب و پروندهٔ همان دانش‌آموز باز می‌شود
  const focused = React.useRef(false);
  React.useEffect(() => {
    if (focused.current || !focusStudentId) return;
    const cls = (data.classes || []).find((c) => c.students.some((s) => s.id === focusStudentId));
    const st = cls?.students.find((s) => s.id === focusStudentId);
    if (cls && st) {
      focused.current = true;
      setTab('students');
      setClassId(cls.id);
      const t = setTimeout(() => setDetail(st), 350);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [focusStudentId, data.classes]);

  // sheets
  const [sOpen, setSOpen] = useState(false);
  const [sForm, setSForm] = useState<Student>({ id: '', name: '', parentPhone: '', nationalId: '' });
  const [cOpen, setCOpen] = useState(false);
  const [cEditId, setCEditId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cGrade, setCGrade] = useState('');
  const [tOpen, setTOpen] = useState(false);
  const [tForm, setTForm] = useState<Teacher>({ id: '', name: '', subject: '', phone: '', role: 'teacher', nationalId: '', personnelCode: '', fatherName: '', birthDate: '' });
  const [iOpen, setIOpen] = useState(false);
  const [iGrid, setIGrid] = useState<string[][]>([]);
  const [iFamilyFirst, setIFamilyFirst] = useState(false);
  const [iFamTouched, setIFamTouched] = useState(false);
  const [iOverrides, setIOverrides] = useState<Record<number, ColRole>>({});
  const [iEditCol, setIEditCol] = useState<number | null>(null);
  const [iBusy, setIBusy] = useState(false);
  const [iErr, setIErr] = useState<string>('');
  // سرصفحهٔ سند: کلاس/شعبه و پایه (کاربر خواسته کلاس از خودِ سند خوانده شود)
  const [iSheet, setISheet] = useState<SheetMeta | undefined>(undefined);
  // پیام‌های اعتبارسنجی فرم‌ها (کاربر خواسته حالت خطا هم سنجیده و خوانا باشد)
  const [sErr, setSErr] = useState<Record<string, string>>({});
  /** تأیید دوم برای نام تکراری (کاربر می‌تواند بگوید «واقعاً دو نفرند») */
  const [dupOk, setDupOk] = useState('');
  const [cErr, setCErr] = useState<Record<string, string>>({});
  const [tErr, setTErr] = useState<Record<string, string>>({});
  const [iUseSheetClass, setIUseSheetClass] = useState(true);
  const iParsed = useMemo(
    () =>
      iGrid.length
        ? parseStudentGrid(iGrid, {
            familyFirst: iFamTouched ? iFamilyFirst : undefined,
            roleOverrides: iOverrides,
          })
        : null,
    [iGrid, iFamilyFirst, iFamTouched, iOverrides],
  );
  const iRows: ParsedStudent[] = iParsed?.students || [];
  // student detail + rep confirm + record add
  const [detail, setDetail] = useState<Student | null>(null);
  const [repConfirm, setRepConfirm] = useState<Student | null>(null);
  const [recAdd, setRecAdd] = useState<StudentRecordType | null>(null);
  const [recNote, setRecNote] = useState('');
  // یادداشت تاریخ‌دار (دانش‌آموز و پرسنل)
  const todayStr = useMemo(() => { const [y, m, d] = todayJalali(); return jalaliKey(y, m, d); }, []);
  const [noteText, setNoteText] = useState('');
  const [noteDate, setNoteDate] = useState(() => { const [y, m, d] = todayJalali(); return jalaliKey(y, m, d); });

  const cls = data.classes.find((c) => c.id === classId);
  const editingTeacher = tForm.id ? data.teachers.find((t) => t.id === tForm.id) : null;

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
  /** سابقهٔ تاریخ‌دار غیبت/تأخیر از حضور و غیاب (نزولی) */
  const attHistory = (studentId: string) => studentAttendanceHistory(data.attendance, studentId, { limit: 40 });
  /** «1405-09-21» ⇒ «۲۱ آذر ۱۴۰۵» */
  const dateLabelOf = (key: string) => {
    const [y, m, d] = key.split('-').map((x) => parseInt(x, 10));
    return y && m && d ? formatJalali(y, m, d) : key;
  };

  // ---- students ----
  const saveStudent = () => {
    const errs: Record<string, string> = {};
    const nm = sForm.name.trim();
    if (!nm) errs.name = 'نام و نام خانوادگی را وارد کنید.';
    else if (nm.length < 3) errs.name = 'نام و نام خانوادگی دست‌کم ۳ حرف باشد.';
    const ph = String(sForm.parentPhone || '').replace(/\D/g, '');
    if (ph && ph.length !== 11) errs.parentPhone = 'شمارهٔ همراه باید ۱۱ رقم باشد (مثال: ۰۹۱۲۰۰۰۰۰۰۰).';
    const nid = String(sForm.nationalId || '').replace(/\D/g, '');
    if (nid && nid.length !== 10) errs.nationalId = 'کد ملی باید دقیقاً ۱۰ رقم باشد.';
    setSErr(errs);
    if (Object.keys(errs).length) return;
    // هشدار «تکراری» (نه مسدودسازی): در یک کلاس، دو دانش‌آموز با نام و نام پدر یکسان
    // معمولاً یعنی ثبت دوباره. کاربر با فشار دوم تأیید می‌کند که واقعاً دو نفرند.
    if (!sForm.id) {
      const key = `${normalizePerson(nm)}|${normalizePerson(sForm.fatherName)}`;
      const twins = (data.classes.find((c) => c.id === classId)?.students || []).filter(
        (s) => `${normalizePerson(s.name)}|${normalizePerson(s.fatherName)}` === key,
      );
      if (twins.length && dupOk !== key) {
        setDupOk(key);
        setSErr({ name: `«${nm}» با همین نام پدر در این کلاس هست. اگر دو نفر جدا هستند، دوباره «ذخیره» را بزنید.` });
        return;
      }
    }
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: sForm.id ? c.students.map((s) => s.id === sForm.id ? { ...s, ...sForm } : s) : [...c.students, { ...sForm, id: uid() }] }) }));
    logEvent(sForm.id ? 'student.edit' : 'student.create', sForm.name);
    setSOpen(false);
  };
  const removeStudent = (id: string) => {
    const before = data;
    update((d) => ({ ...d, classes: d.classes.map((c) => c.id !== classId ? c : { ...c, students: c.students.filter((s) => s.id !== id) }) }));
    undo.show('دانش‌آموز حذف شد', () => update(() => before));
    logEvent('student.delete', data.classes.find((c) => c.id === classId)?.students.find((x) => x.id === id)?.name);
  };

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

  // ---- یادداشت‌های تاریخ‌دار ----
  const makeNote = (): DatedNote | null => {
    if (!noteText.trim()) return null;
    return { id: uid(), date: (noteDate || '').trim() || todayStr, text: noteText.trim() };
  };
  const addStudentNote = (student: Student) => {
    const n = makeNote();
    if (!n) return;
    update((d) => ({ ...d, classes: d.classes.map((c) => ({ ...c, students: c.students.map((s) => s.id === student.id ? { ...s, notes: [n, ...(s.notes || [])] } : s) })) }));
    setNoteText('');
  };
  const removeStudentNote = (studentId: string, noteId: string) => {
    const before = data;
    update((d) => ({ ...d, classes: d.classes.map((c) => ({ ...c, students: c.students.map((s) => s.id === studentId ? { ...s, notes: (s.notes || []).filter((n) => n.id !== noteId) } : s) })) }));
    undo.show('یادداشت حذف شد', () => update(() => before));
  };
  const addTeacherNote = (teacher: Teacher) => {
    const n = makeNote();
    if (!n) return;
    update((d) => ({ ...d, teachers: d.teachers.map((t) => t.id === teacher.id ? { ...t, notes: [n, ...(t.notes || [])] } : t) }));
    setNoteText('');
  };
  const removeTeacherNote = (teacherId: string, noteId: string) => {
    update((d) => ({ ...d, teachers: d.teachers.map((t) => t.id === teacherId ? { ...t, notes: (t.notes || []).filter((n) => n.id !== noteId) } : t) }));
  };

  // ---- class ----
  /** بازکردن شیت «کلاس جدید» */
  const openNewClass = () => { setCEditId(null); setCName(''); setCGrade(''); setCOpen(true); };
  /** بازکردن شیت «ویرایش کلاس» */
  const openEditClass = (c: SchoolClass) => { setCEditId(c.id); setCName(c.name); setCGrade(c.grade || ''); setCOpen(true); };

  /**
   * ذخیرهٔ کلاس (نو یا ویرایش‌شده).
   * در ویرایش، نام جدید در برنامهٔ کلاسی، امتحان‌ها و جلسات هم اعمال می‌شود
   * تا نام قدیمی در هیچ بخشی از برنامه باقی نماند.
   */
  const saveClass = () => {
    const name = cName.trim();
    if (!name) { setCErr({ name: 'نام کلاس را وارد کنید.' }); return; }
    setCErr({});
    if (cEditId) {
      const old = data.classes.find((c) => c.id === cEditId);
      const oldName = old?.name || '';
      update((d) => ({
        ...d,
        classes: updateClass(d.classes, cEditId, { name, grade: cGrade }),
        ...renameClassReferences(oldName, name, d),
      }));
      setCName(''); setCGrade(''); setCEditId(null); setCOpen(false);
      return;
    }
    const id = uid();
    update((d) => ({ ...d, classes: addClass(d.classes, { id, name, grade: cGrade, students: [] }) }));
    setClassId(id); setCName(''); setCGrade(''); setCOpen(false);
  };
  const removeClass = (id: string) => {
    const before = data;
    update((d) => ({ ...d, classes: d.classes.filter((c) => c.id !== id) }));
    undo.show('کلاس حذف شد', () => update(() => before));
    logEvent('class.delete', data.classes.find((c) => c.id === id)?.name);
  };

  // ---- teacher ----
  const saveTeacher = () => {
    if (!tForm.name.trim()) { setTErr({ name: 'نام و نام خانوادگی پرسنل را وارد کنید.' }); return; }
    setTErr({});
    update((d) => ({ ...d, teachers: tForm.id ? d.teachers.map((t) => t.id === tForm.id ? tForm : t) : [...d.teachers, { ...tForm, id: uid() }] }));
    logEvent(tForm.id ? 'teacher.edit' : 'teacher.create', tForm.name);
    setTOpen(false);
  };
  const removeTeacher = (id: string) => {
    const before = data;
    update((d) => ({ ...d, teachers: d.teachers.filter((t) => t.id !== id) }));
    undo.show('پرسنل حذف شد', () => update(() => before));
    logEvent('teacher.delete', data.teachers.find((t) => t.id === id)?.name);
  };

  // ---- وارد کردن اطلاعات (اکسل / CSV / PDF) ----
  const openExcelImport = async () => {
    setIErr(''); setIBusy(true);
    try {
      // نگهبان: اگر پنجرهٔ فایل یا موتور خواندن هرگز پاسخ نداد، دکمه آزاد می‌شود
      const res = await Promise.race([
        pickStudentsFile(),
        new Promise<{ error: 'timeout'; students: never[]; grid: never[] }>((resolve) =>
          setTimeout(() => resolve({ error: 'timeout', students: [], grid: [] }), 90000),
        ),
      ]);
      if (res.error === 'cancel') return;
      if (res.error === 'timeout') {
        setIErr('خواندن این فایل بیش از حد طول کشید. اگر فایل بزرگ است یک بار دیگر امتحان کنید؛ برای فایل PDF نسخهٔ متنی (نه اسکن) و برای داده‌ها فایل اکسل/CSV سریع‌تر است.');
        setIGrid([]); setIOpen(true); return;
      }
      if (res.error === 'read') { setIErr('فایل خوانده نشد. لطفاً فایل را دوباره انتخاب کنید.'); setIGrid([]); setIOpen(true); return; }
      if (res.error === 'pdf-unsupported' || res.error === 'unsupported') {
        setIErr('متن این PDF قابل استخراج نبود (احتمالاً تصویری یا اسکن‌شده است). اگر فایل متنی است، دوباره امتحان کنید یا نسخهٔ اکسل/CSV را بدهید.');
        setIGrid([]); setIOpen(true); return;
      }
      if (!res.students.length) {
        setIErr('در این فایل دانش‌آموزی شناسایی نشد. ستون‌ها می‌توانند «نام»، «نام خانوادگی»، «نام پدر»، «کد ملی»، «تلفن» و «تاریخ تولد» باشند (PDF باید متنی باشد، نه اسکن‌شده).');
        setIGrid([]); setIOpen(true); return;
      }
      setIFamilyFirst(false);
      setIFamTouched(false); // ترتیب نام از خود فایل حدس زده می‌شود
      setIOverrides({});
      setIEditCol(null);
      setISheet(res.sheet);
      setIUseSheetClass(!!res.sheet?.className);
      setIGrid(res.grid);
      setIOpen(true);
    } finally {
      setIBusy(false);
    }
  };

  // ------- کلاس شناسایی‌شده در سند (کلاس/شعبه) -------
  const sheetClassName = (iSheet?.className || '').trim();
  /** کلاسی که در سند نامش خوانده شده و از قبل ساخته شده است */
  const sheetClassMatch = useMemo(
    () =>
      sheetClassName
        ? (data.classes || []).find((c) => classKey(c.name) === classKey(sheetClassName))
        : undefined,
    [sheetClassName, data.classes],
  );
  /** کاربر تأیید کرده دانش‌آموزان در کلاسِ سند بنشینند؟ */
  const useSheetClass = !!sheetClassName && iUseSheetClass;
  /** نام کلاس مقصد (کلاس سند یا کلاس انتخاب‌شده) */
  const importTargetName = useSheetClass ? sheetClassName : (cls?.name || '');
  /** دانش‌آموزان فعلی کلاس مقصد (اگر کلاس سند هنوز ساخته نشده، خالی) */
  const importTargetStudents = useSheetClass ? (sheetClassMatch?.students || []) : (cls?.students || []);

  /**
   * ثبت نتیجهٔ سند در برنامه.
   * • اگر کلاس سند ساخته شده باشد، دانش‌آموزان (با تأیید کاربر) در همان کلاس می‌نشینند.
   * • اگر ساخته نشده باشد، با تأیید کاربر کلاس/شعبه ساخته می‌شود و دانش‌آموزان به آن افزوده می‌شوند.
   * • دانش‌آموز تکراری ساخته نمی‌شود؛ مشخصات متفاوت به‌روز می‌شود، اما نام پدر و کد دانش‌آموزی هرگز.
   */
  const doImport = () => {
    if (!iRows.length) return;
    let targetId = classId;
    let createdClassName = '';
    if (useSheetClass) {
      if (sheetClassMatch) targetId = sheetClassMatch.id;
      else {
        targetId = uid();
        createdClassName = sheetClassName;
      }
    }
    const existing = useSheetClass
      ? (sheetClassMatch?.students || [])
      : ((data.classes || []).find((c) => c.id === targetId)?.students || []);
    const res = mergeImportedStudents(existing, iRows, uid);
    update((d) => {
      const classes = createdClassName
        ? addClass(d.classes, { id: targetId, name: createdClassName, grade: iSheet?.grade || '', students: [] })
        : d.classes;
      return {
        ...d,
        classes: classes.map((c) => {
          if (c.id !== targetId) return c;
          const patches = new Map(res.updates.map((u) => [u.id, u.patch]));
          const students = c.students.map((s) => (patches.has(s.id) ? { ...s, ...patches.get(s.id)! } : s));
          return { ...c, students: [...students, ...res.added] };
        }),
      };
    });
    if (createdClassName) setClassId(targetId);
    logEvent('students.import', createdClassName ? `${createdClassName} (کلاس ساخته شد)` : importTargetName);
    const parts = [mergeSummary(res)];
    if (createdClassName) parts.push(`کلاس «${createdClassName}» ساخته شد`);
    undo.show(parts.join(' · '), undefined, { icon: 'checkmark-circle-outline', ms: 6000 });
    setIGrid([]); setISheet(undefined); setIOpen(false);
  };
  const importCount = iRows.length;
  // پیش‌نمایش: کدام ردیف تازه است، کدام به‌روز می‌شود و کدام تکراری است
  const importPreview = useMemo(
    () => mergeImportedStudents(importTargetStudents, iRows, () => 'preview'),
    [importTargetStudents, iRows],
  );

  const reps = cls ? cls.students.filter((s) => s.isRep) : [];

  return (
    <View style={{ flex: 1 }}>
      {!embedded && <Header title="دانش‌آموزان و پرسنل" subtitle="افزودن، ویرایش، سوابق و نماینده" onBack={onBack} />}
      {!embedded && <View style={{ paddingHorizontal: 16, paddingTop: 12, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <Row gap={8} style={{ backgroundColor: theme.card, borderRadius: 14, padding: 5, borderWidth: 1, borderColor: theme.border }}>
          {([['students', 'دانش‌آموزان', 'people-outline'], ['teachers', 'پرسنل', 'id-card-outline']] as const).map(([k, lbl, ic]) => {
            const active = tab === k;
            return (
              <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 11, borderRadius: 10, backgroundColor: active ? theme.primary : 'transparent', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Ionicons name={ic as any} size={18} color={active ? inkOn(theme.primary) : theme.muted} />
                <T weight="700" size={14} color={active ? inkOn(theme.primary) : theme.subtext}>{lbl}</T>
              </Pressable>
            );
          })}
        </Row>
      </View>}

      {tab === 'students' ? (
        <FlatList
          data={cls?.students ?? []}
          keyExtractor={(st) => st.id}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews
          ListHeaderComponent={
            <>
          <Row gap={8} style={{ marginBottom: 6 }}>
            <View style={{ flex: 1 }}><SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.id }))} value={classId} onChange={setClassId} /></View>
          </Row>
          <Row gap={8} style={{ marginBottom: 12 }}>
            <Pressable onPress={openNewClass} style={{ flex: 1, minHeight: 44, backgroundColor: theme.primarySoft, paddingVertical: 11, borderRadius: 12, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 6 }}><Ionicons name="add" size={18} color={theme.primary} /><T weight="700" color={theme.primary} size={13}>کلاس جدید</T></Pressable>
            <Pressable accessibilityLabel="وارد کردن اطلاعات" onPress={openExcelImport} style={{ flex: 1, minHeight: 44, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, paddingVertical: 11, borderRadius: 12, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 6 }}><Ionicons name="cloud-upload-outline" size={18} color={theme.subtext} /><T weight="700" color={theme.subtext} size={13}>{iBusy ? 'در حال خواندن…' : 'وارد کردن اطلاعات'}</T></Pressable>
          </Row>

          {/* class stats card */}
          {cls && (
            <Card style={{ marginBottom: 12 }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
                <Row gap={10}><View style={{ width: 44, height: 44, borderRadius: 13, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="easel-outline" size={22} color={theme.primary} /></View><View><T weight="800" size={16}>{cls.name}</T><T size={12} color={theme.muted}>{cls.grade ? `پایه ${cls.grade}` : 'کلاس'}</T></View></Row>
                <Row gap={10} style={{ alignItems: 'center' }}>
                  {cls ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="ویرایش کلاس" onPress={() => openEditClass(cls)} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="create-outline" size={20} color={theme.primary} />
                    </Pressable>
                  ) : null}
                  {data.classes.length > 1 && <Pressable accessibilityRole="button" accessibilityLabel="حذف کلاس" onPress={() => removeClass(classId)} hitSlop={6} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>}
                </Row>
              </Row>
              <Row gap={8}>
                <StatBox theme={theme} label="دانش‌آموز" value={cls.students.length} color={theme.primary} />
                <GlassSurface theme={theme} tone="inset" radius={12} style={{ flex: 2, paddingVertical: 10, paddingHorizontal: 12, justifyContent: 'center' }}>
                  <Row gap={6} style={{ alignItems: 'center' }}>
                    <Ionicons name="ribbon-outline" size={15} color={theme.success} />
                    <T size={11.5} color={theme.muted}>نمایندهٔ کلاس</T>
                  </Row>
                  <T size={13} weight="800" color={reps.length ? theme.text : theme.muted} numberOfLines={1} style={{ marginTop: 3 }}>
                    {reps.length ? reps[0].name : 'تعیین نشده'}
                  </T>
                </GlassSurface>
              </Row>
            </Card>
          )}

              <T size={12} color={theme.muted} style={{ marginBottom: 8 }}>برای مشاهده سوابق روی نام بزنید • برای تعیین نماینده ۳ ثانیه نگه دارید</T>
            </>
          }
          ListEmptyComponent={<EmptyState icon="person-add-outline" title="دانش‌آموزی ثبت نشده" subtitle="با دکمه + یا ورود از اکسل اضافه کنید" />}
          renderItem={({ item: st, index: i }) => {
            const s = attStats(st.id);
            return (
                  <Pressable key={st.id} accessibilityRole="button" accessibilityLabel={`پروندهٔ ${st.name}`} onPress={() => setDetail(st)} onLongPress={() => setRepConfirm(st)} delayLongPress={3000}>
                    <Card style={{ marginBottom: 10 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Row gap={10} style={{ flex: 1 }}>
                          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}><T size={13} weight="700" color={theme.subtext}>{toFa(i + 1)}</T></View>
                          <View style={{ flex: 1 }}>
                            <Row gap={6}><T weight="600">{st.name}</T>{st.isRep && <View style={{ backgroundColor: theme.success + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}><T size={11.5} weight="700" color={theme.success}>نماینده</T></View>}</Row>
                            <T size={12} color={theme.muted}>{st.parentPhone ? toFa(st.parentPhone) : 'بدون شماره'}{(s.absence || s.late) ? ` • غیبت ${toFa(s.absence)} • تأخیر ${toFa(s.late)}` : ''}</T>
                          </View>
                        </Row>
                        <Row gap={12}>
                          <Pressable accessibilityLabel="ویرایش دانش‌آموز" onPress={() => { setSForm(st); setSOpen(true); }} hitSlop={6} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="create-outline" size={19} color={theme.accent} /></Pressable>
                          <Pressable accessibilityLabel="حذف دانش‌آموز" onPress={() => removeStudent(st.id)} hitSlop={6} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
                        </Row>
                      </Row>
                    </Card>
                  </Pressable>
            );
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
          <Card style={{ marginBottom: 12, padding: 14, borderRadius: 18 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <T size={13} weight="800">پرسنل مدرسه</T>
              <T size={11.5} color={theme.muted}>{toFa(String(data.teachers.length))} نفر</T>
            </Row>
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 8 }}>
              {PERSONNEL_ROLES.map((r) => {
                const n = data.teachers.filter((t) => (t.role || 'teacher') === r.key).length;
                if (!n) return null;
                return (
                  <View key={r.key} style={{ backgroundColor: theme.primarySoft, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4 }}>
                    <T size={11.5} weight="700" color={theme.primary}>{r.label} {toFa(String(n))}</T>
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
                  <T size={11.5} color={theme.muted}>({toFa(String(list.length))})</T>
                </Row>
                {list.map((t) => (
                  <Pressable key={t.id} accessibilityLabel={`تماس با ${t.name}`} onPress={() => (t.phone ? contact.open({ name: t.name, phone: t.phone }) : (setTForm(t), setTOpen(true)))}>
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
                            {!!(t.notes && t.notes.length) && (
                              <Row gap={4} style={{ alignItems: 'center', marginTop: 3 }}>
                                <Ionicons name="document-text-outline" size={12} color={theme.accent} />
                                <T size={11.5} weight="700" color={theme.accent}>{toFa(t.notes.length)} یادداشت تاریخ‌دار</T>
                              </Row>
                            )}
                            {(t.personnelCode || t.nationalId || t.birthDate) ? (
                              <T size={11.5} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>
                                {t.personnelCode ? `کد پرسنلی ${toFa(t.personnelCode)}` : ''}
                                {t.nationalId ? `${t.personnelCode ? ' · ' : ''}کد ملی ${toFa(t.nationalId)}` : ''}
                                {t.birthDate ? `${(t.personnelCode || t.nationalId) ? ' · ' : ''}تولد ${toFa(t.birthDate)}` : ''}
                              </T>
                            ) : null}
                          </View>
                        </Row>
                        <Row gap={12}>
                          {t.phone ? <Pressable accessibilityLabel={`پیامک به ${t.name}`} onPress={() => contact.open({ name: t.name, phone: t.phone })} hitSlop={6}><Ionicons name="chatbubble-ellipses-outline" size={19} color={theme.primary} /></Pressable> : null}
                          <Pressable accessibilityLabel="ویرایش پرسنل" onPress={() => { setTForm(t); setTOpen(true); }} hitSlop={6} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="create-outline" size={19} color={theme.accent} /></Pressable>
                          <Pressable accessibilityLabel="حذف پرسنل" onPress={() => removeTeacher(t.id)} hitSlop={6} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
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
        onPress={() => { if (tab === 'students') { setSForm({ id: '', name: '', fatherName: '', parentPhone: '', nationalId: '', birthDate: '', flags: {} }); setSOpen(true); } else { setTForm({ id: '', name: '', subject: '', phone: '', role: 'teacher', nationalId: '', personnelCode: '', fatherName: '', birthDate: '' }); setTOpen(true); } }}
      />

      {/* student / teacher edit sheets */}
      <Sheet visible={sOpen} onClose={() => setSOpen(false)} title={sForm.id ? 'ویرایش دانش‌آموز' : 'دانش‌آموز جدید'}>
        <Field label="نام و نام خانوادگی" required value={sForm.name} error={sErr.name}
          onChangeText={(t) => { setSForm({ ...sForm, name: t }); if (sErr.name) setSErr({ ...sErr, name: '' }); }} />
        <Field label="نام پدر" value={sForm.fatherName || ''} onChangeText={(t) => setSForm({ ...sForm, fatherName: t })} placeholder="مثلاً حسن" />
        <Field label="شماره تماس اولیا" value={sForm.parentPhone || ''} error={sErr.parentPhone}
          onChangeText={(t) => { setSForm({ ...sForm, parentPhone: t }); if (sErr.parentPhone) setSErr({ ...sErr, parentPhone: '' }); }} placeholder="09120000000" keyboardType="phone-pad" />
        <Field label="کد ملی (اختیاری)" value={sForm.nationalId || ''} error={sErr.nationalId}
          onChangeText={(t) => { setSForm({ ...sForm, nationalId: t }); if (sErr.nationalId) setSErr({ ...sErr, nationalId: '' }); }} keyboardType="number-pad" />
        <DateField label="تاریخ تولد (شمسی، اختیاری)" value={sForm.birthDate || ''} onChange={(k) => setSForm({ ...sForm, birthDate: k })} />

        <T size={12.5} weight="600" color={theme.subtext} style={{ marginBottom: 8 }}>وضعیت‌های خاص (چند مورد را می‌توانی انتخاب کنی)</T>
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {STUDENT_FLAGS.map((f) => {
            const on = !!(sForm.flags && sForm.flags[f.key]);
            return (
              <Pressable
                key={f.key}
                accessibilityLabel={f.label}
                onPress={() => setSForm({ ...sForm, flags: { ...(sForm.flags || {}), [f.key]: !on } })}
                style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, minHeight: 44, backgroundColor: on ? f.color + '1F' : theme.cardAlt, borderWidth: 1.2, borderColor: on ? f.color : theme.border }}
              >
                <Ionicons name={f.icon as any} size={16} color={on ? f.color : theme.muted} />
                <T size={12.5} weight={on ? '700' : '500'} color={on ? f.color : theme.subtext}>{f.label}</T>
              </Pressable>
            );
          })}
        </View>

        <Button label="ذخیره" icon="save-outline" onPress={saveStudent} />
      </Sheet>

      <Sheet visible={cOpen} onClose={() => setCOpen(false)} title={cEditId ? 'ویرایش کلاس' : 'کلاس جدید'}>
        <Field label="نام کلاس" required value={cName} error={cErr.name}
          onChangeText={(t) => { setCName(t); if (cErr.name) setCErr({ ...cErr, name: '' }); }} placeholder="هفتم یک" />
        <Field label="پایه (اختیاری)" value={cGrade} onChangeText={setCGrade} placeholder="هفتم" />
        {cEditId ? (
          <T size={11.5} color={theme.muted} style={{ marginBottom: 10, lineHeight: 18 }}>
            با تغییر نام کلاس، همین نام در برنامهٔ کلاسی، برنامهٔ امتحانی و جلسات با اولیا هم به‌روز می‌شود.
          </T>
        ) : null}
        <Button label={cEditId ? 'ذخیرهٔ تغییرات' : 'افزودن کلاس'} icon={cEditId ? 'save-outline' : 'add'} onPress={saveClass} />
      </Sheet>

      <Sheet visible={tOpen} onClose={() => setTOpen(false)} title={tForm.id ? 'ویرایش پرسنل' : 'پرسنل جدید'}>
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>نقش در مدرسه</T>
        <SelectRow
          options={PERSONNEL_ROLES.map((r) => ({ label: r.label, value: r.key }))}
          value={tForm.role || 'teacher'}
          onChange={(v) => setTForm({ ...tForm, role: v as PersonnelRole })}
        />
        <T size={11.5} color={theme.muted} style={{ marginTop: -6, marginBottom: 12 }}>
          نقش فعلی: {roleMeta(tForm.role).label}
        </T>

        <Field label="نام و نام خانوادگی" required value={tForm.name} error={tErr.name}
          onChangeText={(t) => { setTForm({ ...tForm, name: t }); if (tErr.name) setTErr({ ...tErr, name: '' }); }} placeholder="مثلاً خانم موسوی" />
        <Row gap={10}>
          <View style={{ flex: 1 }}><Field label="کد ملی" value={tForm.nationalId || ''} onChangeText={(t) => setTForm({ ...tForm, nationalId: t })} placeholder="0012345678" keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="کد پرسنلی" value={tForm.personnelCode || ''} onChangeText={(t) => setTForm({ ...tForm, personnelCode: t })} placeholder="12345678" keyboardType="number-pad" /></View>
        </Row>
        <Row gap={10}>
          <View style={{ flex: 1 }}><Field label="نام پدر" value={tForm.fatherName || ''} onChangeText={(t) => setTForm({ ...tForm, fatherName: t })} placeholder="مثلاً حسن" /></View>
          <View style={{ flex: 1 }}><DateField label="تاریخ تولد (شمسی)" value={tForm.birthDate || ''} onChange={(k) => setTForm({ ...tForm, birthDate: k })} /></View>
        </Row>
        <Field label="درس تخصصی" value={tForm.subject} onChangeText={(t) => setTForm({ ...tForm, subject: t })} placeholder="مثلاً ریاضی (برای مدیر و معاونین اختیاری)" />
        <Field label="شمارهٔ تماس" value={tForm.phone} onChangeText={(t) => setTForm({ ...tForm, phone: t })} placeholder="09130000000" keyboardType="phone-pad" />
        <T size={11.5} color={theme.muted} style={{ marginBottom: 10, lineHeight: 18 }}>
          تاریخ تولد را شمسی و به شکل سال-ماه-روز وارد کنید (اختیاری).
        </T>

        {editingTeacher && (
          <>
            <T size={14} weight="800" style={{ marginBottom: 8 }}>یادداشت‌های تاریخ‌دار</T>
            <DateField label="تاریخ یادداشت (شمسی)" value={noteDate} onChange={setNoteDate} />
            <Field label="متن یادداشت" value={noteText} onChangeText={setNoteText} placeholder="مثلاً جلسهٔ آموزشی، مأموریت، تذکر" multiline />
            <Button label="ثبت یادداشت" icon="create-outline" variant="soft" onPress={() => addTeacherNote(editingTeacher)} />
            <View style={{ height: 10 }} />
            {(editingTeacher.notes || []).length === 0 ? (
              <Card><Row gap={10}><Ionicons name="document-text-outline" size={20} color={theme.muted} /><T color={theme.muted}>یادداشتی ثبت نشده است.</T></Row></Card>
            ) : (editingTeacher.notes || []).map((n) => (
              <NoteRow key={n.id} theme={theme} note={n} onRemove={() => removeTeacherNote(editingTeacher.id, n.id)} />
            ))}
            <View style={{ height: 4 }} />
          </>
        )}

        <Button label="ذخیره" icon="save-outline" onPress={saveTeacher} />
      </Sheet>

      <Sheet visible={iOpen} onClose={() => { setIOpen(false); setIGrid([]); }} title="وارد کردن اطلاعات">
        {iErr ? (
          <>
            <Card style={{ marginBottom: 12, backgroundColor: theme.cardAlt }}><Row gap={10}><Ionicons name="alert-circle-outline" size={20} color={theme.danger} /><T size={12.5} color={theme.subtext} style={{ flex: 1, lineHeight: 22 }}>{iErr}</T></Row></Card>
            <Button label="انتخاب فایل دیگر" icon="folder-open-outline" variant="soft" onPress={openExcelImport} />
          </>
        ) : (
          <>
            <T size={12.5} color={theme.subtext} style={{ marginBottom: 10, lineHeight: 22 }}>
              فایل اکسل (xlsx / xls)، CSV یا PDF را انتخاب کنید. ستون‌های «نام و نام خانوادگی»، «نام پدر»، «کد ملی»، «تلفن همراه» و «تاریخ تولد» به‌صورت خودکار تشخیص داده می‌شوند؛ پیش از ثبت، فهرست را ببینید و تأیید کنید.
            </T>
            {!!sheetClassName && (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: useSheetClass }}
                accessibilityLabel={sheetClassMatch ? `نشاندن دانش‌آموزان در کلاس ${sheetClassMatch.name}` : `ساختن کلاس ${sheetClassName} و نشاندن دانش‌آموزان`}
                onPress={() => setIUseSheetClass((v) => !v)}
                style={{
                  marginBottom: 10, padding: 12, borderRadius: 14, minHeight: 44,
                  backgroundColor: useSheetClass ? theme.primarySoft : theme.cardAlt,
                  borderWidth: 1, borderColor: useSheetClass ? theme.primary : theme.border,
                }}
              >
                <Row gap={8} style={{ alignItems: 'center' }}>
                  <Ionicons name={useSheetClass ? 'checkbox' : 'square-outline'} size={20} color={useSheetClass ? theme.primary : theme.muted} />
                  <T size={13} weight="800" color={useSheetClass ? theme.primary : theme.text} style={{ flex: 1 }}>
                    {sheetClassMatch
                      ? `نشاندن در کلاس «${sheetClassMatch.name}»`
                      : `ساختن کلاس «${sheetClassName}» و نشاندن دانش‌آموزان`}
                  </T>
                </Row>
                <T size={11.5} color={theme.subtext} style={{ marginTop: 6, lineHeight: 18 }}>
                  {[iSheet?.grade ? `پایه: ${iSheet.grade}` : '', iSheet?.school ? `مدرسه: ${iSheet.school}` : '', iSheet?.teacher ? `دبیر: ${iSheet.teacher}` : '']
                    .filter(Boolean).join(' · ') || 'کلاس از سرصفحهٔ سند خوانده شد.'}
                  {sheetClassMatch ? ' · این کلاس از قبل ساخته شده است.' : ' · کلاس با تأیید شما ساخته می‌شود.'}
                </T>
              </Pressable>
            )}
            <Card style={{ marginBottom: 12, backgroundColor: theme.primarySoft }}>
              <Row gap={8}><Ionicons name="document-text-outline" size={18} color={theme.primary} /><T size={13} weight="800" face="body" color={theme.primary}>{toFa(importCount)} دانش‌آموز شناسایی شد</T></Row>
              <T size={11.5} color={theme.subtext} style={{ marginTop: 4 }}>
                {[
                  importPreview.added.length ? `${toFa(importPreview.added.length)} نفر تازه` : '',
                  importPreview.updates.length ? `${toFa(importPreview.updates.length)} نفر به‌روز می‌شوند` : '',
                  importPreview.unchanged ? `${toFa(importPreview.unchanged)} نفر تکراری و بی‌تغییر` : '',
                ].filter(Boolean).join(' · ') || 'همهٔ ردیف‌ها تکراری و بی‌تغییرند.'}
                {importTargetName ? ` · کلاس «${importTargetName}»` : ''}
              </T>
              <T size={11} color={theme.muted} style={{ marginTop: 6, lineHeight: 17 }}>
                نام پدر و کد دانش‌آموزی هرگز با فایل جدید تغییر نمی‌کند؛ دو نفر با نام یکسان و نام پدر متفاوت، دو دانش‌آموز جدا هستند.
              </T>
            </Card>
            {iParsed && iParsed.mapping.columns.length > 0 && (
              <Card style={{ marginBottom: 10, backgroundColor: theme.cardAlt }}>
                <Row gap={6} style={{ alignItems: 'center', marginBottom: 8 }}>
                  <Ionicons name="sparkles-outline" size={15} color={theme.primary} />
                  <T size={12} weight="800">ستون‌های شناسایی‌شده (هوشمند)</T>
                </Row>
                <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>
                  {iParsed.mapping.columns.map((c) => (
                    <Pressable
                      key={c.index}
                      accessibilityLabel={`اصلاح ستون ${c.header || c.index}`}
                      onPress={() => setIEditCol(iEditCol === c.index ? null : c.index)}
                      style={{
                        backgroundColor: iEditCol === c.index ? theme.primary : theme.primarySoft,
                        borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4,
                        flexDirection: 'row-reverse', alignItems: 'center', gap: 4,
                      }}
                    >
                      <T size={11.5} weight="700" color={iEditCol === c.index ? '#fff' : theme.primary}>{ROLE_LABEL[c.role]} ← {c.header || 'بدون عنوان'}</T>
                      <Ionicons name="create-outline" size={11.5} color={iEditCol === c.index ? '#fff' : theme.primary} />
                    </Pressable>
                  ))}
                </View>
                <T size={11.5} color={theme.muted} style={{ marginTop: 6 }}>اگر ستونی اشتباه تشخیص داده شد، روی آن بزنید و نقشش را درست کنید.</T>

                {iEditCol !== null && (
                  <View style={{ marginTop: 8, backgroundColor: theme.card, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: theme.border }}>
                    <T size={11.5} weight="800" face="body" color={theme.subtext} style={{ marginBottom: 8 }}>
                      نقش ستون «{iParsed.mapping.headers[iEditCol] || `ستون ${toFa(iEditCol + 1)}`}»
                    </T>
                    <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>
                      {(['name', 'first', 'last', 'father', 'nid', 'phone', 'birth', 'class', 'row', 'other'] as ColRole[]).map((r) => {
                        const active = iParsed.mapping.roles[iEditCol] === r;
                        return (
                          <Pressable
                            key={r}
                            accessibilityLabel={`نقش ${ROLE_LABEL[r]}`}
                            onPress={() => { setIOverrides({ ...iOverrides, [iEditCol]: r }); setIEditCol(null); }}
                            style={{
                              backgroundColor: active ? theme.primary : theme.cardAlt,
                              borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6,
                              borderWidth: 1, borderColor: active ? theme.primary : theme.border,
                            }}
                          >
                            <T size={11.5} weight="700" color={active ? '#fff' : theme.subtext}>{ROLE_LABEL[r]}</T>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}
                {iParsed.mapping.roles.includes('first') && iParsed.mapping.roles.includes('last') && (
                  <Pressable
                    accessibilityLabel="تغییر ترتیب نام"
                    onPress={() => { setIFamTouched(true); setIFamilyFirst((v) => (iFamTouched ? !v : !(iParsed?.mapping.familyFirst ?? false))); }}
                    style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: theme.card, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 9, borderWidth: 1, borderColor: theme.border }}
                  >
                    <Ionicons name="swap-horizontal" size={16} color={theme.primary} />
                    <T size={11.5} weight="700" color={theme.subtext} style={{ flex: 1 }}>
                      ترتیب نام در اپ: {(iFamTouched ? iFamilyFirst : (iParsed?.mapping.familyFirst ?? false)) ? 'نام خانوادگی + نام' : 'نام + نام خانوادگی'}
                    </T>
                    <Ionicons name="repeat-outline" size={15} color={theme.muted} />
                  </Pressable>
                )}
                {!!iParsed.warnings.length && (
                  <T size={11.5} color={theme.muted} style={{ marginTop: 8, lineHeight: 18 }}>{iParsed.warnings.join(' ')}</T>
                )}
              </Card>
            )}
            {iRows.map((r, i) => {
              const st = importPreview.statuses[i];
              const dup = st === 'duplicate';
              const upd = st === 'updated';
              const updInfo = upd ? importPreview.updates.find((u) => u.name === r.name) : undefined;
              return (
                <Row key={`${r.name}-${i}`} gap={8} style={{ justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }}>
                  <View style={{ flex: 1 }}>
                    <T size={12.5} weight="600" numberOfLines={1}>{r.name}</T>
                    <T size={11.5} color={theme.muted} numberOfLines={1}>
                      {[r.fatherName ? `پدر: ${r.fatherName}` : '', r.nationalId ? `کد دانش‌آموزی ${toFa(r.nationalId)}` : '', r.parentPhone ? toFa(r.parentPhone) : ''].filter(Boolean).join(' · ') || 'اطلاعات تکمیلی ندارد'}
                    </T>
                    {!!updInfo?.fields.length && (
                      <T size={11} color={theme.warning} numberOfLines={1} style={{ marginTop: 2 }}>
                        {`به‌روزرسانی: ${updInfo.fields.map((f) => FIELD_LABEL[f]).join('، ')}`}
                      </T>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
                    <Ionicons
                      name={upd ? 'sync-circle' : dup ? 'remove-circle-outline' : 'checkmark-circle'}
                      size={17}
                      color={upd ? theme.primary : dup ? theme.muted : theme.success}
                    />
                    <T size={11.5} weight="700" color={upd ? theme.primary : dup ? theme.muted : theme.success}>
                      {upd ? 'به‌روز' : dup ? 'تکراری' : 'تازه'}
                    </T>
                  </View>
                </Row>
              );
            })}
            <View style={{ height: 12 }} />
            <Button
              label={
                importPreview.added.length && importPreview.updates.length
                  ? `افزودن ${toFa(importPreview.added.length)} و به‌روز کردن ${toFa(importPreview.updates.length)}`
                  : importPreview.added.length
                    ? `افزودن ${toFa(importPreview.added.length)} دانش‌آموز${importTargetName ? ` به کلاس «${importTargetName}»` : ''}`
                    : importPreview.updates.length
                      ? `به‌روز کردن ${toFa(importPreview.updates.length)} دانش‌آموز`
                      : 'ثبت (بدون تغییر)'
              }
              icon="cloud-upload-outline"
              onPress={doImport}
            />
            <Button label="انتخاب فایل دیگر" icon="folder-open-outline" variant="ghost" onPress={openExcelImport} style={{ marginTop: 8 }} />
          </>
        )}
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
                  <View style={{ flex: 1 }}><Row gap={6}><T weight="800" size={16}>{liveDetail.name}</T>{liveDetail.isRep && <View style={{ backgroundColor: theme.success + '22', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}><T size={11.5} weight="700" color={theme.success}>نماینده</T></View>}</Row><T size={12} color={theme.muted}>{liveDetail.parentPhone ? toFa(liveDetail.parentPhone) : 'بدون شماره تماس'}{liveDetail.birthDate ? ` · تولد ${toFa(liveDetail.birthDate)}` : ''}</T>
                  <T size={11.5} color={theme.muted} style={{ marginTop: 2 }}>{liveDetail.fatherName ? `نام پدر: ${liveDetail.fatherName}` : 'نام پدر ثبت نشده'}{liveDetail.nationalId ? ` · کد ملی ${toFa(liveDetail.nationalId)}` : ''}</T>
                  {!!(liveDetail.flags && STUDENT_FLAGS.some((f) => liveDetail.flags?.[f.key])) && (
                    <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {STUDENT_FLAGS.filter((f) => liveDetail.flags?.[f.key]).map((f) => (
                        <View key={f.key} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, backgroundColor: f.color + '1A', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
                          <Ionicons name={f.icon as any} size={12} color={f.color} />
                          <T size={11.5} weight="700" color={f.color}>{f.label}</T>
                        </View>
                      ))}
                    </View>
                  )}</View>
                </Row>
              </Row>
              {liveDetail.parentPhone && (
                <Button label="ارسال پیامک به اولیا" icon="chatbubble-ellipses-outline" variant="soft" style={{ marginTop: 12 }} onPress={() => contact.open({ name: `اولیای ${liveDetail.name}`, phone: liveDetail.parentPhone!, smsBody: 'اولیای محترم، دربارهٔ وضعیت فرزندتان نیاز به هماهنگی داریم. مدیریت مدرسه' })} />
              )}
            </Card>

            {/* attendance summary */}
            <Row gap={8} style={{ marginBottom: 12 }}>
              <StatBox theme={theme} label="غیبت (حضوروغیاب)" value={attStats(liveDetail.id).absence} color={theme.danger} />
              <StatBox theme={theme} label="تأخیر (حضوروغیاب)" value={attStats(liveDetail.id).late} color={theme.warning} />
            </Row>

            {/* سابقهٔ تاریخ‌دار حضور و غیاب (ثبت خودکار از صفحهٔ حضور) */}
            <T size={14} weight="800" style={{ marginBottom: 8 }}>سابقهٔ حضور و غیاب (با تاریخ)</T>
            {attHistory(liveDetail.id).length === 0 ? (
              <Card style={{ marginBottom: 14 }}>
                <Row gap={10}>
                  <Ionicons name="calendar-clear-outline" size={20} color={theme.muted} />
                  <T size={12} color={theme.muted} style={{ flex: 1 }}>تا امروز غیبت یا تأخیری برای این دانش‌آموز ثبت نشده است.</T>
                </Row>
              </Card>
            ) : (
              <Card style={{ marginBottom: 14, padding: 0 }}>
                {attHistory(liveDetail.id).map((h, i) => (
                  <Row key={`${h.dateKey}-${i}`} style={{ justifyContent: 'space-between', paddingVertical: 9, paddingHorizontal: 12, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
                    <Row gap={9} style={{ flex: 1 }}>
                      <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: (h.status === 'late' ? theme.warning : theme.danger) + '1A', alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={h.status === 'late' ? 'time-outline' : 'close-circle-outline'} size={16} color={h.status === 'late' ? theme.warning : theme.danger} />
                      </View>
                      <T size={12.5} weight="700" style={{ flex: 1 }}>{dateLabelOf(h.dateKey)}</T>
                    </Row>
                    <T size={11.5} weight="800" color={h.status === 'late' ? theme.warning : theme.danger}>{h.status === 'late' ? 'تأخیر' : 'غایب'}</T>
                  </Row>
                ))}
                <T size={11.5} color={theme.muted} style={{ padding: 10, lineHeight: 17 }}>
                  این سوابق به‌طور خودکار از ثبت حضور و غیاب همان روز ساخته می‌شوند و جزو داده‌های ذخیره‌شدهٔ برنامه‌اند.
                </T>
              </Card>
            )}

            <T size={14} weight="800" style={{ marginBottom: 8 }}>ثبت سابقه جدید</T>
            <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {(Object.keys(RECORD_META) as StudentRecordType[]).map((k) => (
                <Pressable key={k} onPress={() => { setRecAdd(k); setRecNote(''); }} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, minHeight: 44 }}>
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

            <View style={{ height: 6 }} />
            <T size={14} weight="800" style={{ marginBottom: 8 }}>یادداشت‌های تاریخ‌دار</T>
            <DateField label="تاریخ یادداشت (شمسی)" value={noteDate} onChange={setNoteDate} />
            <Field label="متن یادداشت" value={noteText} onChangeText={setNoteText} placeholder="مثلاً پیگیری وضعیت درسی" multiline />
            <Button label="ثبت یادداشت" icon="create-outline" variant="soft" onPress={() => addStudentNote(liveDetail)} />
            <View style={{ height: 10 }} />
            {(liveDetail.notes || []).length === 0 ? (
              <Card><Row gap={10}><Ionicons name="document-text-outline" size={20} color={theme.muted} /><T color={theme.muted}>یادداشتی ثبت نشده است.</T></Row></Card>
            ) : (liveDetail.notes || []).map((n) => (
              <NoteRow key={n.id} theme={theme} note={n} onRemove={() => removeStudentNote(liveDetail.id, n.id)} />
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

function NoteRow({ theme, note, onRemove }: { theme: any; note: DatedNote; onRemove: () => void }) {
  return (
    <Card style={{ marginBottom: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={10} style={{ flex: 1 }}>
          <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="calendar-outline" size={17} color={theme.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <T size={11.5} weight="700" color={theme.primary}>{toFa(note.date)}</T>
            <T size={12.5} color={theme.subtext} style={{ lineHeight: 21, marginTop: 2 }}>{note.text}</T>
          </View>
        </Row>
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="حذف یادداشت"><Ionicons name="trash-outline" size={17} color={theme.danger} /></Pressable>
      </Row>
    </Card>
  );
}

function StatBox({ theme, label, value, color }: { theme: any; label: string; value: number; color: string }) {
  return (
    <GlassSurface theme={theme} tone="inset" radius={12} style={{ flex: 1, paddingVertical: 12, alignItems: 'center' }}>
      <T weight="800" size={20} color={color}>{toFa(value)}</T>
      <T size={11.5} color={theme.muted} center style={{ marginTop: 2 }}>{label}</T>
    </GlassSurface>
  );
}
