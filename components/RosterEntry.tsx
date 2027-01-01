import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { useStore, uid, STUDENT_FLAGS, type Student, type SchoolClass } from '../lib/store';
import { addClass, renameClassReferences, updateClass } from '../lib/domain/classes';
import { toEn } from '../lib/persian';
import { normalizePerson } from '../lib/domain/students';
import { Button, Card, EmptyState, Field, SelectRow, Sheet, T, useTheme } from './ui';
import { DateField } from './Fields';

export type RosterRequest =
  | { kind: 'student'; classId: string; student?: Student }
  | { kind: 'class'; schoolClass?: SchoolClass };

/** یک اقدام در خود کارت؛ شناسهٔ نامعتبر هرگز به کلاس اول تبدیل نمی‌شود. */
export function RosterEmpty({ classes, classId, onStart, onSelect }: {
  classes: SchoolClass[]; classId: string; onStart: (r: RosterRequest) => void; onSelect: (id: string) => void;
}) {
  const cls = classes.find(c => c.id === classId);
  const none = classes.length === 0;
  return (
    <Card style={{ marginBottom: 12 }}>
      <EmptyState icon={none ? 'easel-outline' : 'people-outline'}
        title={none ? 'هنوز کلاسی ندارید' : cls ? 'این کلاس هنوز دانش‌آموز ندارد' : 'کلاس را انتخاب کنید'}
        subtitle={none ? 'برای ثبت دانش‌آموز، اول کلاس او را بسازید.' : cls ? `اولین دانش‌آموز را در «${cls.name}» ثبت کنید.` : 'کلاس مقصد را از فهرست انتخاب کنید.'}
        action={none ? <Button label="ساخت اولین کلاس" icon="add" onPress={() => onStart({ kind: 'class' })} />
          : cls ? <Button label="افزودن اولین دانش‌آموز" icon="person-add-outline" onPress={() => onStart({ kind: 'student', classId: cls.id })} />
          : <SelectRow options={classes.map(c => ({ label: c.name, value: c.id }))} value="" onChange={onSelect} />}
      />
    </Card>
  );
}

/** فرم‌های واقعی افراد: همان ورودی‌ها و اعتبارسنجی، یک Sheet از هر دو نقطهٔ ورود. */
export function RosterEntry({ request, onSelectClass, onClose }: {
  request: RosterRequest; onSelectClass: (id: string) => void; onClose: () => void;
}) {
  const theme = useTheme();
  const { data, update, logEvent } = useStore();
  const [step, setStep] = useState(request.kind);
  // Sheet نگاشت حرکت را در اولین رندر می‌سازد؛ بستن با حرکت هم باید مرحلهٔ فعلی را بخواند.
  const stepRef = useRef(step);
  const go = (s: RosterRequest['kind']) => { stepRef.current = s; setStep(s); };
  const [classId, setClassId] = useState(request.kind === 'student' ? request.classId : '');
  const [sForm, setSForm] = useState<Student>(() => (request.kind === 'student' && request.student) ||
    { id: '', name: '', fatherName: '', parentPhone: '', nationalId: '', birthDate: '', flags: {} });
  const [sErr, setSErr] = useState<Record<string, string>>({});
  const [dupOk, setDupOk] = useState('');
  const editedClass = request.kind === 'class' ? request.schoolClass : undefined;
  const cEditId = editedClass?.id;
  const [cName, setCName] = useState(editedClass?.name || '');
  const [cGrade, setCGrade] = useState(editedClass?.grade || '');
  const [cErr, setCErr] = useState<Record<string, string>>({});
  const cls = data.classes.find(c => c.id === classId);
  const [pending, setPending] = useState<{ id: string; classId: string; name: string; editing: boolean } | null>(null);

  // جدا از تابع خالصِ update: وقتی رکورد در کلاس درستِ store دیده شد، رویداد بساز و فرم را ببند.
  // نوشتن روی دیسک همچنان از همان مسیر محلیِ برنامه انجام می‌شود.
  useEffect(() => {
    if (!pending) return;
    const found = data.classes.find(c => c.id === pending.classId)?.students.find(s => s.id === pending.id);
    setPending(null);
    if (!found || found.name !== pending.name) {
      setSErr({ target: 'ثبت نشد. فهرست کلاس تغییر کرده است؛ کلاس مقصد را بررسی کنید.' });
      return;
    }
    logEvent(pending.editing ? 'student.edit' : 'student.create', found.name);
    onSelectClass(pending.classId);
    onClose();
  }, [pending, data.classes, logEvent, onSelectClass, onClose]);

  const chooseTarget = (id: string) => {
    setClassId(id); setDupOk(''); setSErr(e => ({ ...e, target: '', name: '' }));
  };
  const openClassForDraft = () => { setCName(''); setCGrade(''); setCErr({}); go('class'); };
  const close = () => {
    if (stepRef.current === 'class' && request.kind === 'student') go('student');
    else onClose();
  };
  const saveClass = () => {
    const name = cName.trim();
    if (!name) { setCErr({ name: 'نام کلاس را وارد کنید.' }); return; }
    if (cEditId) {
      const old = data.classes.find(c => c.id === cEditId);
      if (!old) { setCErr({ name: 'این کلاس دیگر وجود ندارد.' }); return; }
      update(d => ({ ...d, classes: updateClass(d.classes, cEditId, { name, grade: cGrade }),
        ...renameClassReferences(old.name, name, d) }));
      onClose(); return;
    }
    const id = uid();
    update(d => ({ ...d, classes: addClass(d.classes, { id, name, grade: cGrade, students: [] }) }));
    onSelectClass(id);
    if (request.kind === 'student') { chooseTarget(id); go('student'); }
    else onClose();
  };
  const saveStudent = () => {
    if (pending) return;
    const errs: Record<string, string> = {};
    const nm = sForm.name.trim();
    if (!nm) errs.name = 'نام و نام خانوادگی را وارد کنید.';
    else if (nm.length < 3) errs.name = 'نام و نام خانوادگی دست‌کم ۳ حرف باشد.';
    const ph = toEn(sForm.parentPhone || '').trim();
    if (ph && !/^\d{11}$/.test(ph)) errs.parentPhone = 'شمارهٔ همراه باید ۱۱ رقم باشد (مثال: ۰۹۱۲۰۰۰۰۰۰۰).';
    const nid = toEn(sForm.nationalId || '').trim();
    if (nid && !/^\d{10}$/.test(nid)) errs.nationalId = 'کد ملی باید دقیقاً ۱۰ رقم باشد.';
    if (!cls) errs.target = data.classes.length
      ? 'دانش‌آموز ثبت نشد. کلاس مقصد را از فهرست انتخاب کنید.'
      : 'دانش‌آموز ثبت نشد. ابتدا یک کلاس بسازید؛ نام واردشده باقی می‌ماند.';
    else if (sForm.id && !cls.students.some(s => s.id === sForm.id)) errs.target = 'این دانش‌آموز دیگر در کلاس نیست؛ ویرایش ثبت نشد.';
    setSErr(errs);
    if (!cls || Object.keys(errs).length) return;
    if (!sForm.id) {
      const same = (s: Student) => normalizePerson(s.name) === normalizePerson(nm) && normalizePerson(s.fatherName) === normalizePerson(sForm.fatherName);
      const key = JSON.stringify([cls.id, normalizePerson(nm), normalizePerson(sForm.fatherName)]);
      if (cls.students.some(same) && dupOk !== key) {
        setDupOk(key);
        setSErr({ name: `«${nm}» با همین نام پدر در این کلاس هست. اگر دو نفر جدا هستند، دوباره «ذخیره» را بزنید.` });
        return;
      }
    }
    const student = { ...sForm, name: nm, ...(sForm.parentPhone !== undefined ? { parentPhone: ph } : {}), ...(sForm.nationalId !== undefined ? { nationalId: nid } : {}), id: sForm.id || uid() };
    const editing = !!sForm.id;
    update(d => {
      const dest = d.classes.find(c => c.id === classId);
      if (!dest || dest.students.some(s => s.id === student.id) !== editing) return d;
      const students = editing ? dest.students.map(s => s.id === student.id ? { ...s, ...student } : s) : [...dest.students, student];
      return { ...d, classes: d.classes.map(c => c.id !== classId ? c : { ...c, students }) };
    });
    setPending({ id: student.id, classId, name: nm, editing });
  };
  const title = step === 'class' ? (cEditId ? 'ویرایش کلاس' : 'کلاس جدید') : (sForm.id ? 'ویرایش دانش‌آموز' : 'دانش‌آموز جدید');
  return (
    <Sheet visible onClose={close} title={title}>
      {step === 'class' ? <View key="class">
        {request.kind === 'student' && <T size={13} color={theme.subtext} style={{ marginBottom: 12 }}>پس از ساخت کلاس به فرم دانش‌آموز برمی‌گردید. نام واردشده باقی می‌ماند.</T>}
        <Field label="نام کلاس" required value={cName} error={cErr.name}
          onChangeText={(t) => { setCName(t); if (cErr.name) setCErr({ ...cErr, name: '' }); }} placeholder="هفتم یک" />
        <Field label="پایه (اختیاری)" value={cGrade} onChangeText={setCGrade} placeholder="هفتم" />
        {cEditId ? (
          <T size={11.5} color={theme.muted} style={{ marginBottom: 10, lineHeight: 18 }}>
            با تغییر نام کلاس، همین نام در برنامهٔ کلاسی، برنامهٔ امتحانی و جلسات با اولیا هم به‌روز می‌شود.
          </T>
        ) : null}
        <Button label={cEditId ? 'ذخیرهٔ تغییرات' : 'افزودن کلاس'} icon={cEditId ? 'save-outline' : 'add'} onPress={saveClass} />
        {request.kind === 'student' && <Button label="بازگشت به فرم دانش‌آموز" variant="ghost" style={{ marginTop: 8 }} onPress={close} />}
      </View> : <View key="student">
        <T weight="700" style={{ marginBottom: 8 }}>{cls ? `کلاس مقصد: ${cls.name}` : 'کلاس مقصد انتخاب نشده است'}</T>
        {!sForm.id && data.classes.length > 0 && (data.classes.length > 1 || !cls) &&
          <SelectRow options={data.classes.map(c => ({ label: c.name, value: c.id }))} value={classId} onChange={chooseTarget} />}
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

        {!!sErr.target && <View accessibilityRole="alert"><T size={13} color={theme.danger} style={{ marginBottom: 8 }}>{sErr.target}</T></View>}
        {!sForm.id && <Button label={data.classes.length ? 'ساخت کلاس جدید' : 'ساخت اولین کلاس'} variant="ghost" icon="easel-outline" onPress={openClassForDraft} style={{ marginBottom: 8 }} />}
        <Button label="ذخیره" icon="save-outline" disabled={!!pending} onPress={saveStudent} />
      </View>}
    </Sheet>
  );
}
