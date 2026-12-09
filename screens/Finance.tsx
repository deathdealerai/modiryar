import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable, Modal, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, SelectRow, useTheme, useLayout } from '../components/ui';
import { Segmented } from '../components/Segmented';
import { PressableScale, Stagger, useHaptics } from '../components/motion';
import { useStore, uid, FinanceEntry, Contribution } from '../lib/store';
import { toFa, toEn, todayJalali, jalaliKey, jMonths } from '../lib/persian';
import { faMoney, faToman, parseMoney, shortMoney } from '../lib/money';
import { pickPhoto, dataUriKB, savePhotoToDevice } from '../lib/photo';

const todayKey = () => {
  const [y, m, d] = todayJalali();
  return jalaliKey(y, m, d);
};

/** تاریخ نمایشی با ارقام فارسی: ۱۴۰۵-۰۹-۱۸ */
const faDate = (k: string) => toFa(String(k || ''));
/** نرمال‌سازی ورودی کاربر به کلید لاتین */
const normDate = (k: string) => toEn(String(k || '')).replace(/[^\d-]/g, '') || todayKey();

/** «۱۴۰۵-۰۹-۱۸» → «۱۸ آذر ۱۴۰۵» */
function prettyKey(k: string): string {
  const [y, m, d] = String(k || '').split('-').map((x) => Number(x));
  if (!y || !m || !d) return k || '—';
  return `${toFa(String(d))} ${jMonths[m - 1] ?? ''} ${toFa(String(y))}`;
}

type Row2 = { kind: 'expense' | 'income'; label: string; icon: any; color: string };

const KIND: Record<'expense' | 'income', Row2> = {
  expense: { kind: 'expense', label: 'هزینه', icon: 'arrow-up-circle', color: '#E5484D' },
  income: { kind: 'income', label: 'دریافت', icon: 'arrow-down-circle', color: '#16A34A' },
};

export function Finance() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const haptics = useHaptics();

  const [seg, setSeg] = useState<'contrib' | 'entries'>('contrib');
  const [classId, setClassId] = useState('');

  // ---------- مشارکت مردمی ----------
  const [student, setStudent] = useState<{ id: string; name: string; classId: string } | null>(null);
  const [cAmount, setCAmount] = useState('');
  const [cDate, setCDate] = useState(faDate(todayKey()));
  const [cNote, setCNote] = useState('');

  // ---------- هزینه / دریافت ----------
  const [eOpen, setEOpen] = useState(false);
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [eTitle, setETitle] = useState('');
  const [eAmount, setEAmount] = useState('');
  const [eInvoice, setEInvoice] = useState('');
  const [eDate, setEDate] = useState(faDate(todayKey()));
  const [eNote, setENote] = useState('');
  const [ePhoto, setEPhoto] = useState<string | undefined>(undefined);
  const [zoom, setZoom] = useState<string | null>(null);
  const [savedTo, setSavedTo] = useState<string>('');

  const totals = useMemo(() => {
    const contrib = data.contributions.reduce((a, c) => a + c.amount, 0);
    const incomeExtra = data.finance.filter((f) => f.kind === 'income').reduce((a, f) => a + f.amount, 0);
    const expense = data.finance.filter((f) => f.kind === 'expense').reduce((a, f) => a + f.amount, 0);
    const photoKB = data.finance.reduce((a, f) => a + dataUriKB(f.photo), 0);
    return { contrib, incomeExtra, income: contrib + incomeExtra, expense, balance: contrib + incomeExtra - expense, photoKB };
  }, [data.contributions, data.finance]);

  const classes = classId ? data.classes.filter((c) => c.id === classId) : data.classes;

  const studentTotal = (id: string) => data.contributions.filter((c) => c.studentId === id).reduce((a, c) => a + c.amount, 0);

  // ---------- ذخیرهٔ مشارکت ----------
  const saveContribution = () => {
    const amount = parseMoney(cAmount);
    if (!student || amount <= 0) return;
    haptics('success');
    update((d) => ({
      ...d,
      contributions: [
        { id: uid(), studentId: student.id, classId: student.classId, amount, dateKey: normDate(cDate), note: cNote.trim() || undefined },
        ...d.contributions,
      ],
    }));
    setCAmount(''); setCNote('');
  };

  const removeContribution = (id: string) => update((d) => ({ ...d, contributions: d.contributions.filter((c) => c.id !== id) }));

  // ---------- ذخیرهٔ هزینه/دریافت ----------
  const openEntry = (k: 'expense' | 'income' = 'expense') => {
    setKind(k); setETitle(''); setEAmount(''); setEInvoice(''); setEDate(faDate(todayKey())); setENote(''); setEPhoto(undefined);
    setEOpen(true);
  };

  const saveEntry = () => {
    const amount = parseMoney(eAmount);
    if (!eTitle.trim() || amount <= 0) return;
    haptics('success');
    const entry: FinanceEntry = {
      id: uid(),
      kind,
      title: eTitle.trim(),
      amount,
      dateKey: normDate(eDate),
      invoiceNo: eInvoice.trim() || undefined,
      photo: ePhoto,
      note: eNote.trim() || undefined,
    };
    update((d) => ({ ...d, finance: [entry, ...d.finance] }));
    setEOpen(false);
  };

  const takePhoto = async (source: 'camera' | 'library') => {
    const uri = await pickPhoto(source);
    if (!uri) return;
    setEPhoto(uri);
    haptics('light');
    // روی نسخهٔ نصبی، یک نسخه هم در گالری/فایل‌های دستگاه ذخیره می‌شود
    if (Platform.OS !== 'web') {
      const res = await savePhotoToDevice(uri, `modiryar-receipt-${Date.now()}.jpg`);
      setSavedTo(res.ok ? res.where : '');
    }
  };

  const saveCurrentPhoto = async (uri: string) => {
    const res = await savePhotoToDevice(uri, `modiryar-receipt-${Date.now()}.jpg`);
    haptics(res.ok ? 'success' : 'warning');
    setSavedTo(res.ok ? res.where : 'ذخیره نشد');
  };

  const removeEntry = (id: string) => update((d) => ({ ...d, finance: d.finance.filter((f) => f.id !== id) }));

  const entries = useMemo(
    () => [...data.finance].sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0)),
    [data.finance],
  );

  const myContributions = student ? data.contributions.filter((c) => c.studentId === student.id) : [];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="امور مالی" subtitle="مشارکت‌های مردمی، هزینه‌ها و فاکتورها" />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 150, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {/* خلاصهٔ مالی */}
        <Card style={{ borderRadius: 24, padding: 16 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <T size={15} weight="800">خلاصهٔ مالی</T>
            <T size={11} color={theme.muted}>{totals.photoKB > 0 ? `تصاویر: ${toFa(String(totals.photoKB))} کیلوبایت` : ''}</T>
          </Row>
          <Row gap={8} style={{ marginTop: 12 }}>
            <View style={{ flex: 1, backgroundColor: theme.success + '12', borderRadius: 16, padding: 12 }}>
              <Row gap={5} style={{ alignItems: 'center' }}>
                <Ionicons name="arrow-down-circle" size={15} color={theme.success} />
                <T size={11} color={theme.success} weight="700">دریافتی</T>
              </Row>
              <T size={15} weight="800" color={theme.success} style={{ marginTop: 6 }} numberOfLines={1}>{shortMoney(totals.income)} تومان</T>
            </View>
            <View style={{ flex: 1, backgroundColor: theme.danger + '12', borderRadius: 16, padding: 12 }}>
              <Row gap={5} style={{ alignItems: 'center' }}>
                <Ionicons name="arrow-up-circle" size={15} color={theme.danger} />
                <T size={11} color={theme.danger} weight="700">هزینه</T>
              </Row>
              <T size={15} weight="800" color={theme.danger} style={{ marginTop: 6 }} numberOfLines={1}>{shortMoney(totals.expense)} تومان</T>
            </View>
            <View style={{ flex: 1, backgroundColor: theme.primarySoft, borderRadius: 16, padding: 12 }}>
              <Row gap={5} style={{ alignItems: 'center' }}>
                <Ionicons name="wallet" size={15} color={theme.primary} />
                <T size={11} color={theme.primary} weight="700">{totals.balance < 0 ? 'بدهی' : 'مانده'}</T>
              </Row>
              <T size={15} weight="800" color={theme.primary} style={{ marginTop: 6 }} numberOfLines={1}>{shortMoney(Math.abs(totals.balance))} تومان</T>
            </View>
          </Row>
          <T size={11} color={theme.muted} style={{ marginTop: 10, lineHeight: 18 }}>
            از این مبلغ، {faToman(totals.contrib)} مشارکت مردمی و {faToman(totals.incomeExtra)} دریافتی دیگر است.
          </T>
        </Card>

        <View style={{ marginTop: 14 }}>
          <Segmented
            value={seg}
            onChange={(k) => setSeg(k as 'contrib' | 'entries')}
            items={[
              { key: 'contrib', label: 'مشارکت مردمی', icon: 'heart-outline' },
              { key: 'entries', label: 'هزینه و فاکتور', icon: 'receipt-outline' },
            ]}
          />
        </View>

        {/* ------------------------------------------------ مشارکت‌های مردمی */}
        {seg === 'contrib' ? (
          <View style={{ marginTop: 14 }}>
            <SelectRow
              options={[{ label: 'همهٔ کلاس‌ها', value: '' }, ...data.classes.map((c) => ({ label: c.name, value: c.id }))]}
              value={classId}
              onChange={setClassId}
            />

            {data.classes.length === 0 ? (
              <EmptyState icon="people-outline" title="کلاسی ثبت نشده" subtitle="اول در بخش آموزش، کلاس و دانش‌آموز اضافه کنید." />
            ) : null}

            {classes.map((cls, ci) => {
              const clsTotal = cls.students.reduce((a, s) => a + studentTotal(s.id), 0);
              return (
                <Stagger key={cls.id} index={ci} step={50} style={{ marginBottom: 12 }}>
                  <Card style={{ borderRadius: 22, padding: 14 }}>
                    <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <Row gap={8} style={{ alignItems: 'center' }}>
                        <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name="school-outline" size={16} color={theme.primary} />
                        </View>
                        <View>
                          <T size={14} weight="800">{cls.name}</T>
                          <T size={11} color={theme.muted}>{toFa(String(cls.students.length))} دانش‌آموز</T>
                        </View>
                      </Row>
                      <View style={{ backgroundColor: theme.success + '14', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 }}>
                        <T size={11} weight="700" color={theme.success}>{shortMoney(clsTotal)}</T>
                      </View>
                    </Row>

                    <View style={{ marginTop: 10, gap: 6 }}>
                      {cls.students.map((s) => {
                        const total = studentTotal(s.id);
                        return (
                          <PressableScale
                            key={s.id}
                            haptic="light"
                            scaleTo={0.98}
                            onPress={() => { setStudent({ id: s.id, name: s.name, classId: cls.id }); setCAmount(''); setCDate(faDate(todayKey())); setCNote(''); }}
                          >
                            <Row style={{ alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.bg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}>
                              <Row gap={9} style={{ alignItems: 'center', flex: 1 }}>
                                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                                  <Ionicons name="person" size={15} color={theme.primary} />
                                </View>
                                <T size={13} weight="600" numberOfLines={1} style={{ flex: 1 }}>{s.name}</T>
                              </Row>
                              <Row gap={6} style={{ alignItems: 'center' }}>
                                <T size={12} weight="700" color={total > 0 ? theme.success : theme.muted}>
                                  {total > 0 ? faToman(total) : 'ثبت نشده'}
                                </T>
                                <Ionicons name="chevron-back" size={15} color={theme.muted} />
                              </Row>
                            </Row>
                          </PressableScale>
                        );
                      })}
                      {cls.students.length === 0 ? <T size={12} color={theme.muted} style={{ padding: 8 }}>دانش‌آموزی ندارد.</T> : null}
                    </View>
                  </Card>
                </Stagger>
              );
            })}
          </View>
        ) : (
          /* ------------------------------------------------ هزینه‌ها و فاکتورها */
          <View style={{ marginTop: 14 }}>
            <Row gap={8} style={{ marginBottom: 12 }}>
              <PressableScale onPress={() => openEntry('expense')} haptic="medium" style={{ flex: 1 }} scaleTo={0.97}>
                <View style={{ backgroundColor: theme.danger + '14', borderRadius: 16, paddingVertical: 13, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="camera" size={17} color={theme.danger} />
                  <T size={12.5} weight="800" color={theme.danger}>عکس فاکتور خرید</T>
                </View>
              </PressableScale>
              <PressableScale onPress={() => openEntry('income')} haptic="medium" style={{ flex: 1 }} scaleTo={0.97}>
                <View style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 16, paddingVertical: 13, alignItems: 'center', flexDirection: 'row-reverse', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="add-circle-outline" size={17} color={theme.subtext} />
                  <T size={12.5} weight="800" color={theme.subtext}>ثبت دریافتی</T>
                </View>
              </PressableScale>
            </Row>

            {entries.length === 0 ? (
              <EmptyState
                icon="receipt-outline"
                title="هنوز هزینه‌ای ثبت نشده"
                subtitle="با «عکس فاکتور خرید» عکس فاکتور را بگیرید و مبلغ، تاریخ و شمارهٔ فاکتور را ثبت کنید."
                action={<Button label="افزودن هزینه" icon="add" onPress={() => openEntry('expense')} />}
              />
            ) : (
              entries.map((f, i) => {
                const meta = KIND[f.kind];
                return (
                  <Stagger key={f.id} index={Math.min(i, 8)} step={35}>
                    <Card style={{ borderRadius: 18, padding: 12, marginBottom: 9 }}>
                      <Row gap={10} style={{ alignItems: 'center' }}>
                        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: meta.color + '16', alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name={meta.icon} size={19} color={meta.color} />
                        </View>

                        <View style={{ flex: 1 }}>
                          <T size={13.5} weight="700" numberOfLines={1}>{f.title}</T>
                          <Row gap={6} style={{ alignItems: 'center', marginTop: 3 }}>
                            <T size={10.5} color={theme.muted}>{prettyKey(f.dateKey)}</T>
                            {f.invoiceNo ? <T size={10.5} color={theme.muted}>· فاکتور {toFa(f.invoiceNo)}</T> : null}
                          </Row>
                        </View>

                        {f.photo ? (
                          <Pressable onPress={() => setZoom(f.photo!)}>
                            <Image source={{ uri: f.photo }} style={{ width: 44, height: 44, borderRadius: 10 }} contentFit="cover" transition={200} />
                          </Pressable>
                        ) : null}

                        <View style={{ alignItems: 'flex-start' }}>
                          <T size={13} weight="800" color={meta.color}>{faMoney(f.amount)}</T>
                          <T size={9.5} color={theme.muted}>{f.kind === 'expense' ? 'هزینه' : 'دریافتی'}</T>
                        </View>

                        <Pressable onPress={() => removeEntry(f.id)} hitSlop={10} style={{ padding: 4 }}>
                          <Ionicons name="trash-outline" size={17} color={theme.danger} />
                        </Pressable>
                      </Row>
                    </Card>
                  </Stagger>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {seg === 'entries' ? <FAB onPress={() => openEntry('expense')} icon="add" bottom={104} /> : null}

      {/* ------------------------------------------------ شیت مشارکت دانش‌آموز */}
      <Sheet visible={!!student} onClose={() => setStudent(null)} title={`مشارکت ${student?.name ?? ''}`}>
        <View style={{ backgroundColor: theme.primarySoft, borderRadius: 14, padding: 12, marginBottom: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={12} color={theme.primary} weight="700">جمع مشارکت تاکنون</T>
            <T size={13} weight="800" color={theme.primary}>{faToman(studentTotal(student?.id ?? ''))}</T>
          </Row>
        </View>

        <Field label="مبلغ (تومان)" value={cAmount} onChangeText={setCAmount} placeholder="مثلاً ۵۰۰۰۰۰" keyboardType="numeric" />
        {parseMoney(cAmount) > 0 ? <T size={11.5} color={theme.success} style={{ marginTop: -6, marginBottom: 10 }}>{faToman(parseMoney(cAmount))}</T> : null}
        <Field label="تاریخ (شمسی)" value={cDate} onChangeText={setCDate} placeholder="۱۴۰۵-۰۹-۱۸" />
        <Field label="توضیح (اختیاری)" value={cNote} onChangeText={setCNote} placeholder="مثلاً کمک برای تجهیز کلاس" multiline />
        <Button label="ثبت مشارکت" icon="checkmark-circle" onPress={saveContribution} />

        {myContributions.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <T size={13} weight="800" style={{ marginBottom: 8 }}>مشارکت‌های ثبت‌شده</T>
            {myContributions.map((c: Contribution) => (
              <Row key={c.id} style={{ justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderTopColor: theme.border }}>
                <View style={{ flex: 1 }}>
                  <T size={12.5} weight="700">{faToman(c.amount)}</T>
                  <T size={10.5} color={theme.muted}>{prettyKey(c.dateKey)}{c.note ? ` · ${c.note}` : ''}</T>
                </View>
                <Pressable onPress={() => removeContribution(c.id)} hitSlop={10}>
                  <Ionicons name="trash-outline" size={16} color={theme.danger} />
                </Pressable>
              </Row>
            ))}
          </View>
        )}
      </Sheet>

      {/* ------------------------------------------------ شیت هزینه/دریافت */}
      <Sheet visible={eOpen} onClose={() => setEOpen(false)} title={kind === 'expense' ? 'ثبت هزینه / فاکتور خرید' : 'ثبت دریافتی'}>
        <Segmented
          value={kind}
          onChange={(k) => setKind(k as 'expense' | 'income')}
          items={[
            { key: 'expense', label: 'هزینه', icon: 'arrow-up-circle' },
            { key: 'income', label: 'دریافتی', icon: 'arrow-down-circle' },
          ]}
          style={{ marginBottom: 12 }}
        />

        <Field label={kind === 'expense' ? 'بابت چه چیزی؟' : 'بابت چه دریافتی؟'} value={eTitle} onChangeText={setETitle} placeholder="مثلاً خرید لوازم بهداشتی" />
        <Field label="جمع کل مبلغ (تومان)" value={eAmount} onChangeText={setEAmount} placeholder="مثلاً ۱٬۲۵۰٬۰۰۰" keyboardType="numeric" />
        {parseMoney(eAmount) > 0 ? <T size={11.5} color={theme.primary} style={{ marginTop: -6, marginBottom: 10 }}>{faToman(parseMoney(eAmount))}</T> : null}
        <Row gap={10}>
          <View style={{ flex: 1 }}><Field label="تاریخ (شمسی)" value={eDate} onChangeText={setEDate} placeholder="۱۴۰۵-۰۹-۱۸" /></View>
          <View style={{ flex: 1 }}><Field label="شمارهٔ فاکتور" value={eInvoice} onChangeText={setEInvoice} placeholder="مثلاً ۱۲۰۴۵" keyboardType="numeric" /></View>
        </Row>

        {/* عکس فاکتور */}
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>عکس فاکتور</T>
        {ePhoto ? (
          <View style={{ marginBottom: 10 }}>
            <Pressable onPress={() => setZoom(ePhoto)}>
              <Image source={{ uri: ePhoto }} style={{ width: '100%', height: 170, borderRadius: 14 }} contentFit="cover" transition={250} />
            </Pressable>
            <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <View style={{ flex: 1 }}>
                <T size={10.5} color={theme.muted}>حجم فشرده: {toFa(String(dataUriKB(ePhoto)))} کیلوبایت</T>
                {savedTo ? <T size={10.5} color={theme.success}>در {savedTo} ذخیره شد</T> : null}
              </View>
              <Pressable onPress={() => setEPhoto(undefined)} hitSlop={8}>
                <T size={11} weight="700" color={theme.danger}>حذف عکس</T>
              </Pressable>
            </Row>
          </View>
        ) : (
          <Row gap={8} style={{ marginBottom: 10 }}>
            <PressableScale onPress={() => takePhoto('camera')} haptic="medium" style={{ flex: 1 }} scaleTo={0.97}>
              <View style={{ backgroundColor: theme.primarySoft, borderRadius: 14, paddingVertical: 14, alignItems: 'center', gap: 4 }}>
                <Ionicons name="camera" size={20} color={theme.primary} />
                <T size={11.5} weight="700" color={theme.primary}>گرفتن عکس</T>
              </View>
            </PressableScale>
            <PressableScale onPress={() => takePhoto('library')} haptic="light" style={{ flex: 1 }} scaleTo={0.97}>
              <View style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingVertical: 14, alignItems: 'center', gap: 4 }}>
                <Ionicons name="images-outline" size={20} color={theme.subtext} />
                <T size={11.5} weight="700" color={theme.subtext}>از گالری</T>
              </View>
            </PressableScale>
          </Row>
        )}

        <Field label="توضیح (اختیاری)" value={eNote} onChangeText={setENote} placeholder="مثلاً پرداخت از محل کمک خیر" multiline />
        <Button label="ثبت در امور مالی" icon="checkmark-circle" onPress={saveEntry} />
      </Sheet>

      {/* ------------------------------------------------ نمایش تمام‌صفحهٔ عکس */}
      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)}>
        <Pressable onPress={() => setZoom(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          {zoom ? <Image source={{ uri: zoom }} style={{ width: '100%', height: '80%' }} contentFit="contain" /> : null}
          <Row gap={8} style={{ marginTop: 14, alignItems: 'center' }}>
            <Pressable onPress={() => zoom && saveCurrentPhoto(zoom)} style={{ backgroundColor: theme.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
              <Ionicons name="download-outline" size={17} color="#fff" />
              <T size={12} weight="800" color="#fff">{Platform.OS === 'web' ? 'دانلود تصویر' : 'ذخیره در گالری'}</T>
            </Pressable>
            <Pressable onPress={() => setZoom(null)} style={{ backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 }}>
              <T size={12} weight="700" color="#fff">بستن</T>
            </Pressable>
          </Row>
          {savedTo ? <T size={11} color="#9AE6B4" style={{ marginTop: 8 }}>ذخیره شد در {savedTo}</T> : null}
        </Pressable>
      </Modal>
    </View>
  );
}
