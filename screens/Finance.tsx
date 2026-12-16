import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable, Modal, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { useTourTarget } from '../components/tour/registry';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout } from '../components/ui';
import { DateField, TimeField } from '../components/Fields';
import { PressableScale, Stagger, useHaptics } from '../components/motion';
import { SortableList } from '../components/SortableList';
import { useUndo } from '../components/kit/snackbar';
import { useStore, uid, MoneyCategory, Receipt, Payment, filterYear } from '../lib/store';
import { toFa } from '../lib/persian';
import { faToman, parseMoney, shortMoney } from '../lib/money';
import { pickPhoto, dataUriKB, savePhotoToDevice } from '../lib/photo';
import { todayDateKey, normalizeDateKey, prettyDateKey } from '../lib/domain/dateKey';
import {
  financeTotals,
  totalsByCategory,
  countsByCategory,
  documentsOfCategory,
  latestDocuments,
  removeCategory,
  reorderCategories,
} from '../lib/domain/finance';

const todayKey = todayDateKey;
const faDate = (k: string) => toFa(String(k || ''));
const normDate = normalizeDateKey;
const prettyKey = prettyDateKey;

/** طیف رنگی پاستیلی دسته‌بندی‌ها */
const PASTELS = [
  '#8FD3B0', '#9CC7F7', '#F7C8A3', '#CFE6E8', '#F3B0B0', '#A8D5F5', '#F7E3A3',
  '#F5BEDC', '#A9DFC9', '#F2CBA6', '#B4C7F7', '#E0F0F0', '#D2D2D2', '#BFE3C0',
];

type Kind = 'income' | 'expense';

const KIND_META: Record<Kind, { label: string; one: string; color: string; icon: any; tint: string }> = {
  income: { label: 'دریافت‌ها', one: 'دریافتی', color: '#12874A', icon: 'arrow-down-circle', tint: '#E7F7EE' },
  expense: { label: 'پرداخت‌ها', one: 'پرداختی', color: '#C22B31', icon: 'arrow-up-circle', tint: '#FDECEC' },
};

export function Finance({ onHelp }: { onHelp?: () => void } = {}) {
  // اهداف راهنمای تصویری
  const tSummary = useTourTarget('fin-summary');
  const tIncome = useTourTarget('fin-income');
  const tExpense = useTourTarget('fin-expense');
  const tLatest = useTourTarget('fin-latest');
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update, can, logEvent } = useStore();
  // معاون فقط می‌خواند؛ ثبت/ویرایش/حذف سند و دسته با مدیر است
  const canEdit = can('finance.edit');
  const denyEdit = () => {
    if (canEdit) return false;
    void logEvent('finance.view', 'تلاش برای ویرایش مالی بدون دسترسی');
    return true;
  };
  const undo = useUndo();
  const { contentWidth, width } = useLayout();
  // در نمایشگرهای باریک (≤۳۷۰px) کارت‌های خلاصه زیر هم می‌آیند تا عدد بریده نشود
  const stackSummary = width < 380;
  const haptics = useHaptics();

  // view: home → (income|expense) → category
  // رندر تدریجی اسناد (نسخهٔ ۱٫۰٫۱۰): دفتر مالی با هزار سند هم روان بماند
  const [shownDocs, setShownDocs] = useState(40);
  const [kind, setKind] = useState<Kind | null>(null);
  const [catId, setCatId] = useState<string | null>(null);

  // ---- شیت دسته‌بندی ----
  const [catOpen, setCatOpen] = useState(false);
  const [catEdit, setCatEdit] = useState<MoneyCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(PASTELS[0]);

  // ---- شیت سند ----
  const [docOpen, setDocOpen] = useState(false);
  const [docId, setDocId] = useState<string | null>(null);
  const [dTitle, setDTitle] = useState('');
  const [dAmount, setDAmount] = useState('');
  const [dDate, setDDate] = useState(faDate(todayKey()));
  const [dNote, setDNote] = useState('');
  const [dInvoice, setDInvoice] = useState('');
  const [dPhoto, setDPhoto] = useState<string | undefined>(undefined);
  const [zoom, setZoom] = useState<string | null>(null);
  const [savedTo, setSavedTo] = useState('');

  const cats = kind === 'income' ? data.incomeCategories : data.expenseCategories;
  const setCats = (list: MoneyCategory[]) =>
    update((d) => (kind === 'income' ? { ...d, incomeCategories: list } : { ...d, expenseCategories: list }));

  // فقط اسناد سال تحصیلی فعال (رفع باگ: اسناد سال‌های قبل در جمع‌ها می‌آمدند)
  const receipts = filterYear(data.receipts, data.academicYear);
  const payments = filterYear(data.payments, data.academicYear);
  const contributions = filterYear(data.contributions, data.academicYear);
  const legacy = filterYear<any>(data.finance || [], data.academicYear);

  const totals = useMemo(() => {
    const base = financeTotals({ receipts, payments, contributions, legacy });
    // حجم تصاویر فاکتور (فقط برای نمایش) — جدا از محاسبهٔ مبالغ
    const photoKB = [...payments, ...legacy].reduce((a, f: any) => a + dataUriKB(f.photo), 0);
    return { ...base, photoKB };
  }, [receipts, payments, contributions, legacy]);

  // جمع و شمارش هر دسته در یک گذر محاسبه می‌شود (قبلاً برای هر دسته یک فیلتر کامل اجرا می‌شد)
  const catAggregates = useMemo(() => {
    const docs = kind === 'income' ? receipts : payments;
    return { totals: totalsByCategory(docs), counts: countsByCategory(docs) };
  }, [kind, receipts, payments]);
  const catTotal = (id: string) => catAggregates.totals.get(id) ?? 0;
  const catCount = (id: string) => catAggregates.counts.get(id) ?? 0;

  // ---------------- دسته‌بندی ----------------
  const openNewCat = () => {
    setCatEdit(null); setCatName(''); setCatColor(PASTELS[(cats.length + 3) % PASTELS.length]); setCatOpen(true);
  };
  const openEditCat = (c: MoneyCategory) => {
    haptics('medium');
    setCatEdit(c); setCatName(c.name); setCatColor(c.color); setCatOpen(true);
  };
  const saveCat = () => {
    if (denyEdit()) return;
    const name = catName.trim();
    if (!name) return;
    if (catEdit) {
      setCats(cats.map((c) => (c.id === catEdit.id ? { ...c, name, color: catColor } : c)));
    } else {
      setCats([...cats, { id: uid(), name, color: catColor }]);
    }
    setCatOpen(false);
  };
  const deleteCat = () => {
    if (!catEdit) return;
    const before = data;
    const cleared = removeCategory(data, kind === 'income' ? 'income' : 'expense', catEdit.id);
    undo.show('دسته و اسنادش حذف شد', () => update(() => before));
    update((d) => kind === 'income'
      ? { ...d, incomeCategories: d.incomeCategories.filter((c) => c.id !== catEdit.id), receipts: cleared.receipts }
      : { ...d, expenseCategories: d.expenseCategories.filter((c) => c.id !== catEdit.id), payments: cleared.payments });
    setCatOpen(false);
  };
  const reorderCats = (ids: string[]) => setCats(reorderCategories(cats, ids));

  // ---------------- سند ----------------
  const docs = useMemo(
    () => (catId && kind ? documentsOfCategory(kind, catId, receipts, payments) : []),
    [catId, kind, receipts, payments],
  );

  const openNewDoc = () => {
    setDocId(null); setDTitle(''); setDAmount(''); setDDate(faDate(todayKey())); setDNote(''); setDInvoice(''); setDPhoto(undefined); setSavedTo('');
    setDocOpen(true);
  };
  const openEditDoc = (doc: any) => {
    setDocId(doc.id); setDTitle(doc.title); setDAmount(toFa(String(doc.amount))); setDDate(faDate(doc.dateKey));
    setDNote(doc.note || ''); setDInvoice(doc.invoiceNo || ''); setDPhoto(doc.photo); setSavedTo('');
    setDocOpen(true);
  };
  const saveDoc = () => {
    if (denyEdit()) return;
    const amount = parseMoney(dAmount);
    if (!dTitle.trim() || amount <= 0 || !catId) return;
    haptics('success');
    if (kind === 'income') {
      const item: Receipt = {
        id: docId || uid(), categoryId: catId, title: dTitle.trim(), amount,
        dateKey: normDate(dDate), note: dNote.trim() || undefined, year: data.academicYear,
      };
      update((d) => ({
        ...d,
        receipts: docId ? d.receipts.map((r) => (r.id === docId ? item : r)) : [...d.receipts, item],
      }));
    } else {
      const item: Payment = {
        id: docId || uid(), categoryId: catId, title: dTitle.trim(), amount,
        dateKey: normDate(dDate), invoiceNo: dInvoice.trim() || undefined,
        photo: dPhoto, note: dNote.trim() || undefined, year: data.academicYear,
      };
      update((d) => ({
        ...d,
        payments: docId ? d.payments.map((p) => (p.id === docId ? item : p)) : [...d.payments, item],
      }));
    }
    logEvent(docId ? 'finance.edit' : 'finance.create', `${amount}`.trim() || undefined);
    setDocOpen(false);
  };
  const removeDoc = (id: string) => {
    if (denyEdit()) return;
    logEvent('finance.delete');
    const before = data;
    if (kind === 'income') update((d) => ({ ...d, receipts: d.receipts.filter((r) => r.id !== id) }));
    else update((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== id) }));
    setDocOpen(false);
    undo.show('سند مالی حذف شد', () => update(() => before));
  };

  const takePhoto = async (source: 'camera' | 'library') => {
    const uri = await pickPhoto(source);
    if (!uri) return;
    setDPhoto(uri);
    haptics('light');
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

  const currentCat = cats.find((c) => c.id === catId) || null;
  const meta = kind ? KIND_META[kind] : null;

  // ==================== نمای خانه ====================
  const Home = (
    <>
      <View ref={tSummary} collapsable={false}>
      <Card style={{ borderRadius: 24, padding: 16 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <T size={15} weight="800">خلاصهٔ مالی</T>
          <T size={11.5} color={theme.muted}>{totals.photoKB > 0 ? `تصاویر: ${toFa(String(totals.photoKB))} کیلوبایت` : ''}</T>
        </Row>
        <View style={{ marginTop: 12, flexDirection: stackSummary ? 'column' : 'row', gap: 8 }}>
          {[
            { key: 'income', label: 'دریافتی', value: shortMoney(totals.income), color: theme.success, icon: 'arrow-down-circle', bg: theme.success + '12' },
            { key: 'expense', label: 'پرداختی', value: shortMoney(totals.expense), color: theme.danger, icon: 'arrow-up-circle', bg: theme.danger + '12' },
            { key: 'balance', label: totals.balance < 0 ? 'بدهی' : 'مانده', value: shortMoney(Math.abs(totals.balance)), color: theme.primary, icon: 'wallet', bg: theme.primarySoft },
          ].map((it) => (
            <View
              key={it.key}
              style={{
                flex: 1,
                backgroundColor: it.bg,
                borderRadius: 16,
                padding: 12,
                ...(stackSummary ? { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' } : null),
              }}
            >
              <Row gap={5} style={{ alignItems: 'center' }}>
                <Ionicons name={it.icon as any} size={15} color={it.color} />
                <T size={11.5} weight="700" color={it.color}>{it.label}</T>
              </Row>
              <View style={{ flexDirection: stackSummary ? 'row-reverse' : 'column', alignItems: stackSummary ? 'baseline' : 'flex-start', gap: 4, marginTop: stackSummary ? 0 : 6 }}>
                <T size={16} weight="800" color={it.color} numberOfLines={1} style={{ flexShrink: 1 }}>{it.value}</T>
                <T size={10.5} weight="700" color={it.color} numberOfLines={1} style={{ marginTop: stackSummary ? 0 : 1 }}>تومان</T>
              </View>
            </View>
          ))}
        </View>
      </Card>
      </View>

      {/* دریافت‌ها / پرداخت‌ها */}
      <Row gap={10} style={{ marginTop: 14 }}>
        <PressableScale innerRef={tIncome} accessibilityLabel="دریافت‌ها" style={{ flex: 1 }} scaleTo={0.97} haptic="medium" onPress={() => { setKind('income'); setCatId(null); }}>
          <View style={{ backgroundColor: '#E7F7EE', borderWidth: 1.5, borderColor: '#B7E6CD', borderRadius: 20, padding: 14 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#12874A18', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="arrow-down-circle" size={21} color="#12874A" />
              </View>
              <Ionicons name="chevron-back" size={18} color="#12874A" />
            </Row>
            <T size={15} weight="800" color="#0E6B3B" style={{ marginTop: 10 }}>دریافت‌ها</T>
            <T size={12.5} weight="800" color="#12874A" style={{ marginTop: 2 }} numberOfLines={1}>{shortMoney(totals.income)} تومان</T>
            <T size={11.5} color="#3F7C5E" style={{ marginTop: 3 }}>{toFa(data.incomeCategories.length)} دسته‌بندی • {toFa(receipts.length)} سند</T>
          </View>
        </PressableScale>

        <PressableScale innerRef={tExpense} accessibilityLabel="پرداخت‌ها" style={{ flex: 1 }} scaleTo={0.97} haptic="medium" onPress={() => { setKind('expense'); setCatId(null); }}>
          <View style={{ backgroundColor: '#FDECEC', borderWidth: 1.5, borderColor: '#F6C4C4', borderRadius: 20, padding: 14 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#C22B3118', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="arrow-up-circle" size={21} color="#C22B31" />
              </View>
              <Ionicons name="chevron-back" size={18} color="#C22B31" />
            </Row>
            <T size={15} weight="800" color="#9A2229" style={{ marginTop: 10 }}>پرداخت‌ها</T>
            <T size={12.5} weight="800" color="#C22B31" style={{ marginTop: 2 }} numberOfLines={1}>{shortMoney(totals.expense)} تومان</T>
            <T size={11.5} color="#8C4A4E" style={{ marginTop: 3 }}>{toFa(data.expenseCategories.length)} دسته‌بندی • {toFa(payments.length)} سند</T>
          </View>
        </PressableScale>
      </Row>

      {totals.legacyContrib > 0 && (
        <T size={11.5} color={theme.muted} style={{ marginTop: 10, lineHeight: 19 }}>
          {faToman(totals.legacyContrib)} از مشارکت‌های مردمی ثبت‌شده در نسخهٔ قبل هم در جمع دریافتی‌ها لحاظ شده است.
        </T>
      )}

      {/* آخرین اسناد */}
      <View ref={tLatest} collapsable={false} style={{ marginTop: 18 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <T size={14} weight="800">آخرین اسناد</T>
          <T size={11.5} color={theme.muted}>{toFa(receipts.length + payments.length)} سند</T>
        </Row>
        {receipts.length + payments.length === 0 ? (
          <Card style={{ borderRadius: 20 }}>
            <Row gap={10}>
              <Ionicons name="receipt-outline" size={20} color={theme.muted} />
              <T color={theme.muted} style={{ flex: 1 }}>هنوز سندی ثبت نشده است. از «دریافت‌ها» یا «پرداخت‌ها» شروع کنید.</T>
            </Row>
          </Card>
        ) : (
          <Card style={{ padding: 0, borderRadius: 20 }}>
            {latestDocuments(receipts, payments, 6)
              .map(({ kind: k, doc: d }, i) => {
                const m = KIND_META[k];
                const cat = (k === 'income' ? data.incomeCategories : data.expenseCategories).find((c) => c.id === d.categoryId);
                return (
                  <View key={`${k}-${d.id}`} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: theme.border }}>
                    <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: m.color + '16', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={m.icon} size={18} color={m.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T size={13} weight="700" numberOfLines={1}>{d.title}</T>
                      <T size={11.5} color={theme.muted} numberOfLines={1}>{cat?.name || '—'} • {prettyKey(d.dateKey)}</T>
                    </View>
                    <T size={12.5} weight="800" color={m.color}>{faToman(d.amount)}</T>
                  </View>
                );
              })}
          </Card>
        )}
      </View>
    </>
  );

  // ==================== نمای دسته‌بندی‌ها ====================
  const CatList = kind && (
    <>
      <Card style={{ borderRadius: 18, padding: 13, backgroundColor: meta!.tint, borderColor: meta!.color + '30' }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Row gap={8} style={{ alignItems: 'center' }}>
            <Ionicons name={meta!.icon} size={18} color={meta!.color} />
            <T size={12.5} weight="800" color={meta!.color}>جمع {meta!.label}: {faToman(kind === 'income' ? totals.income : totals.expense)}</T>
          </Row>
          <Pressable onPress={openNewCat} hitSlop={8} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}>
            <Ionicons name="add-circle" size={18} color={meta!.color} />
            <T size={11.5} weight="700" color={meta!.color}>دستهٔ نو</T>
          </Pressable>
        </Row>
      </Card>

      <T size={11.5} color={theme.muted} style={{ marginTop: 12, marginBottom: 8, lineHeight: 18 }}>
        برای ثبت سند، یک دسته را باز کنید و دکمهٔ + را بزنید · برای جابه‌جایی ترتیب، دسته را بگیر و بکش · برای ویرایش، ۴ ثانیه نگه دار
      </T>

      <SortableList
        items={cats}
        idOf={(c) => c.id}
        rowHeight={70}
        onPress={(c) => setCatId(c.id)}
        onReorder={reorderCats}
        onLongPressEdit={openEditCat}
        renderRow={(c, i, st) => (
          <View
            style={{
              flexDirection: 'row-reverse', alignItems: 'center', gap: 11, height: 62,
              backgroundColor: theme.card, borderRadius: 16, paddingHorizontal: 12,
              borderWidth: 1.5, borderColor: st.dragging ? c.color : theme.border,
              shadowColor: '#000', shadowOpacity: st.dragging ? 0.18 : 0, shadowRadius: 12, shadowOffset: { width: 0, height: 6 },
            }}
          >
            <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: c.color + '38', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.color }} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={13.5} weight="700" numberOfLines={1}>{toFa(c.name)}</T>
              <T size={11.5} color={theme.muted}>{toFa(catCount(c.id))} سند • {faToman(catTotal(c.id))}</T>
            </View>
            <Ionicons name="reorder-three-outline" size={18} color={theme.muted} />
            <Ionicons name="chevron-back" size={17} color={theme.muted} />
          </View>
        )}
      />
      {cats.length === 0 && <EmptyState icon="pricetags-outline" title="دسته‌بندی‌ای نیست" subtitle="با «دستهٔ نو» اولین دسته را بسازید." />}
    </>
  );

  // ==================== نمای اسناد یک دسته ====================
  const DocList = kind && catId && currentCat && (
    <>
      <Card style={{ borderRadius: 18, padding: 13, backgroundColor: currentCat.color + '22', borderColor: currentCat.color + '55' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8} style={{ alignItems: 'center' }}>
            <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: currentCat.color }} />
            <T size={13.5} weight="800">{currentCat.name}</T>
          </Row>
          <T size={12.5} weight="800" color={meta!.color}>{faToman(catTotal(catId))}</T>
        </Row>
      </Card>

      {docs.length === 0 ? (
        <View style={{ marginTop: 14 }}>
          <EmptyState
            icon={kind === 'income' ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'}
            title={`هنوز ${meta!.one}ی ثبت نشده`}
            subtitle={kind === 'income' ? 'با دکمهٔ + اولین دریافتی این دسته را ثبت کنید.' : 'با دکمهٔ + اولین پرداختی این دسته را ثبت کنید.'}
            action={<Button label={`افزودن ${meta!.one}`} icon="add" onPress={openNewDoc} />}
          />
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>
          {docs.slice(0, shownDocs).map((doc, i) => (
            <Stagger key={doc.id} index={Math.min(i, 8)} step={35}>
              <Card accessibilityLabel={`سند ${doc.title}`} style={{ borderRadius: 16, padding: 12, marginBottom: 9 }} onPress={() => openEditDoc(doc)}>
                <Row gap={10} style={{ alignItems: 'center' }}>
                  <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: currentCat.color + '30', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={kind === 'income' ? 'cash-outline' : 'card-outline'} size={18} color={meta!.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={13.5} weight="700" numberOfLines={1}>{doc.title}</T>
                    <Row gap={6} style={{ alignItems: 'center', marginTop: 2 }}>
                      <T size={11.5} color={theme.muted}>{prettyKey(doc.dateKey)}</T>
                      {'invoiceNo' in doc && doc.invoiceNo ? <T size={11.5} color={theme.muted}>· فاکتور {toFa(doc.invoiceNo)}</T> : null}
                      {'note' in doc && doc.note ? <T size={11.5} color={theme.muted} numberOfLines={1}>· {doc.note}</T> : null}
                    </Row>
                  </View>
                  {'photo' in doc && doc.photo ? (
                    <Pressable onPress={() => setZoom(doc.photo!)}>
                      <Image source={{ uri: doc.photo }} style={{ width: 40, height: 40, borderRadius: 9 }} contentFit="cover" transition={150} />
                    </Pressable>
                  ) : null}
                  <T size={12.5} weight="800" color={meta!.color}>{faToman(doc.amount)}</T>
                  <Ionicons name="create-outline" size={16} color={theme.muted} />
                </Row>
              </Card>
            </Stagger>
          ))}
          {docs.length > shownDocs && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="نمایش اسناد بیشتر"
              onPress={() => setShownDocs((n) => n + 60)}
              style={{ marginTop: 4, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.border, alignItems: 'center' }}
            >
              <T size={13} weight="700" color={theme.primary}>نمایش بیشتر ({toFa(String(docs.length - shownDocs))} سند دیگر)</T>
            </Pressable>
          )}
        </View>
      )}
    </>
  );

  const title = !kind ? 'امور مالی' : !catId ? KIND_META[kind].label : currentCat?.name || '';
  const subtitle = !kind ? 'دریافت‌ها و پرداخت‌ها با دسته‌بندی و سند' : !catId ? 'دسته‌بندی‌ها' : `${toFa(docs.length)} سند ثبت‌شده`;
  const goBack = () => { if (catId) setCatId(null); else if (kind) setKind(null); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={title}
        subtitle={subtitle}
        onBack={kind ? goBack : undefined}
        help={onHelp}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 150, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {!kind ? Home : !catId ? CatList : DocList}
      </ScrollView>

      {kind && catId && canEdit ? <FAB onPress={openNewDoc} icon="add" bottom={104} label={`افزودن ${meta!.one}`} /> : null}

      {/* ---------- شیت دسته‌بندی ---------- */}
      <Sheet visible={catOpen} onClose={() => setCatOpen(false)} title={catEdit ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}>
        <Field label="نام دسته‌بندی" value={catName} onChangeText={setCatName} placeholder={kind === 'income' ? 'مثلاً خیّرین' : 'مثلاً خرید تجهیزات'} />
        <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 8 }}>رنگ دسته</T>
        <Row gap={8} style={{ flexWrap: 'wrap', marginBottom: 14 }}>
          {PASTELS.map((c) => (
            <Pressable key={c} onPress={() => setCatColor(c)} style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c, alignItems: 'center', justifyContent: 'center', borderWidth: catColor === c ? 3 : 1, borderColor: catColor === c ? theme.text : 'transparent' }}>
              {catColor === c ? <Ionicons name="checkmark" size={17} color="#173234" /> : null}
            </Pressable>
          ))}
        </Row>
        <Button label={catEdit ? 'ذخیرهٔ تغییرات' : 'افزودن دسته'} icon="save-outline" onPress={saveCat} />
        {catEdit && canEdit ? <Button label="حذف دسته و اسناد آن" icon="trash-outline" variant="danger" style={{ marginTop: 8 }} onPress={deleteCat} /> : null}
      </Sheet>

      {/* ---------- شیت سند ---------- */}
      <Sheet visible={docOpen} onClose={() => setDocOpen(false)} title={`${docId ? 'ویرایش' : 'ثبت'} ${meta ? meta.one : ''} — ${currentCat?.name || ''}`}>
        <Field
          label={kind === 'income' ? 'دریافتی بابت چه چیزی؟' : 'پرداخت بابت چه چیزی؟'}
          value={dTitle} onChangeText={setDTitle}
          placeholder={kind === 'income' ? 'مثلاً مشارکت اولیا برای تجهیز کلاس' : 'مثلاً خرید دستکش و مواد شوینده'}
        />
        <Field label="مبلغ (تومان)" value={dAmount} onChangeText={setDAmount} placeholder="مثلاً ۱٬۲۵۰٬۰۰۰" keyboardType="numeric" />
        {parseMoney(dAmount) > 0 ? <T size={11.5} color={meta!.color} style={{ marginTop: -6, marginBottom: 10 }}>{faToman(parseMoney(dAmount))}</T> : null}

        <Row gap={10}>
          <View style={{ flex: 1 }}><DateField label="تاریخ (شمسی)" value={dDate} onChange={(k) => setDDate(faDate(k))} /></View>
          {kind === 'expense' ? (
            <View style={{ flex: 1 }}><Field label="شمارهٔ فاکتور" value={dInvoice} onChangeText={setDInvoice} placeholder="مثلاً ۱۲۰۴۵" keyboardType="numeric" /></View>
          ) : null}
        </Row>

        {kind === 'expense' && (
          <>
            <T size={13} weight="600" color={theme.subtext} style={{ marginBottom: 6 }}>افزودن عکس سند</T>
            {dPhoto ? (
              <View style={{ marginBottom: 10 }}>
                <Pressable onPress={() => setZoom(dPhoto)}>
                  <Image source={{ uri: dPhoto }} style={{ width: '100%', height: 170, borderRadius: 14 }} contentFit="cover" transition={200} />
                </Pressable>
                <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                  <View style={{ flex: 1 }}>
                    <T size={11.5} color={theme.muted}>حجم فشرده: {toFa(String(dataUriKB(dPhoto)))} کیلوبایت</T>
                    {savedTo ? <T size={11.5} color={theme.success}>در {savedTo} ذخیره شد</T> : null}
                  </View>
                  <Pressable onPress={() => setDPhoto(undefined)} hitSlop={8}><T size={11.5} weight="700" color={theme.danger}>حذف عکس</T></Pressable>
                </Row>
              </View>
            ) : (
              <Row gap={8} style={{ marginBottom: 10 }}>
                <PressableScale onPress={() => takePhoto('camera')} haptic="medium" style={{ flex: 1 }} scaleTo={0.97}>
                  <View style={{ backgroundColor: '#FDECEC', borderRadius: 14, paddingVertical: 13, alignItems: 'center', gap: 4 }}>
                    <Ionicons name="camera" size={20} color="#C22B31" />
                    <T size={11.5} weight="700" color="#C22B31">دوربین</T>
                  </View>
                </PressableScale>
                <PressableScale onPress={() => takePhoto('library')} haptic="light" style={{ flex: 1 }} scaleTo={0.97}>
                  <View style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingVertical: 13, alignItems: 'center', gap: 4 }}>
                    <Ionicons name="images-outline" size={20} color={theme.subtext} />
                    <T size={11.5} weight="700" color={theme.subtext}>گالری</T>
                  </View>
                </PressableScale>
              </Row>
            )}
          </>
        )}

        <Field label="توضیح (اختیاری)" value={dNote} onChangeText={setDNote} placeholder="هر توضیحی که لازم می‌دانید" multiline />
        <Button label={docId ? 'ذخیرهٔ تغییرات' : `ثبت ${meta ? meta.one : ''}`} icon="checkmark-circle" onPress={saveDoc} />
        {docId && canEdit ? <Button label="حذف این سند" icon="trash-outline" variant="danger" style={{ marginTop: 8 }} onPress={() => removeDoc(docId)} /> : null}
      </Sheet>

      {/* ---------- نمایش تمام‌صفحهٔ عکس ---------- */}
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
          {savedTo ? <T size={11.5} color="#9AE6B4" style={{ marginTop: 8 }}>ذخیره شد در {savedTo}</T> : null}
        </Pressable>
      </Modal>
    </View>
  );
}
