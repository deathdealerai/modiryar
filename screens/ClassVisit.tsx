import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { inkOn } from '../lib/theme';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SectionHeader, SelectRow, Dropdown, Pill } from '../components/ui';
import { DatePickerJalali } from '../components/DatePickerJalali';
import { useStore, uid, ClassVisit as VisitModel, VisitExtraItem } from '../lib/store';
import { toFa, todayKeyJ, weekDayNameOfKey, shortDateLabel } from '../lib/persian';
import { VISIT_SCALE, DEFAULT_VISIT_ITEMS, visitItemsOf, visitAverageColor, visitAverageLabel, visitText } from '../lib/visits';
import { shareText } from '../lib/share';
import { useHaptics } from '../components/motion';

type Draft = {
  id?: string;
  dateKey: string;
  classId: string;
  teacherId: string;
  ratings: Record<string, number>;
  customItems: VisitExtraItem[];
  strengths: string;
  improvements: string;
};

const emptyDraft = (): Draft => ({
  dateKey: todayKeyJ(),
  classId: '',
  teacherId: '',
  ratings: {},
  customItems: [],
  strengths: '',
  improvements: '',
});

export function ClassVisitScreen({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const haptics = useHaptics();

  const visits = useMemo(
    () => [...(data.classVisits || [])].sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0)),
    [data.classVisits],
  );

  const [draft, setDraft] = useState<Draft | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [note, setNote] = useState('');

  const classOptions = data.classes.map((c) => ({ label: c.name, value: c.id }));
  const teacherOptions = data.teachers.map((t) => ({ label: `${t.name}${t.subject ? ` — ${t.subject}` : ''}`, value: t.id }));

  const openNew = () => { setDraft(emptyDraft()); setNewItem(''); setNote(''); };
  const openEdit = (v: VisitModel) => {
    setDraft({
      id: v.id,
      dateKey: v.dateKey,
      classId: v.classId,
      teacherId: v.teacherId,
      ratings: { ...v.ratings },
      customItems: [...(v.customItems || [])],
      strengths: v.strengths,
      improvements: v.improvements,
    });
    setNewItem(''); setNote('');
  };

  const allItems = (d: Draft) => [...DEFAULT_VISIT_ITEMS, ...d.customItems];

  const setRating = (itemId: string, val: number) =>
    setDraft((d) => (d ? { ...d, ratings: { ...d.ratings, [itemId]: val } } : d));

  const addCustomItem = () => {
    const label = newItem.trim();
    if (!label || !draft) return;
    haptics('light');
    setDraft({ ...draft, customItems: [...draft.customItems, { id: uid(), label }] });
    setNewItem('');
  };

  const removeCustomItem = (id: string) =>
    setDraft((d) => {
      if (!d) return d;
      const ratings = { ...d.ratings };
      delete ratings[id];
      return { ...d, customItems: d.customItems.filter((x) => x.id !== id), ratings };
    });

  const save = () => {
    if (!draft) return;
    const cls = data.classes.find((c) => c.id === draft.classId);
    const teacher = data.teachers.find((t) => t.id === draft.teacherId);
    if (!cls || !teacher) { haptics('warning'); setNote('کلاس و دبیر مربوطه را انتخاب کنید.'); return; }
    haptics('success');
    const visit: VisitModel = {
      id: draft.id || uid(),
      dateKey: draft.dateKey,
      classId: cls.id,
      className: cls.name,
      teacherId: teacher.id,
      teacherName: teacher.name,
      ratings: draft.ratings as VisitModel['ratings'],
      customItems: draft.customItems,
      strengths: draft.strengths,
      improvements: draft.improvements,
      createdAt: Date.now(),
    };
    update((d) => {
      const list = d.classVisits || [];
      const exists = list.some((x) => x.id === visit.id);
      return { ...d, classVisits: exists ? list.map((x) => (x.id === visit.id ? visit : x)) : [visit, ...list] };
    });
    setDraft(null);
    setNote('');
  };

  const remove = (id: string) =>
    update((d) => ({ ...d, classVisits: (d.classVisits || []).filter((v) => v.id !== id) }));

  const doShare = async (v: VisitModel) => {
    const res = await shareText(`گزارش بازدید کلاس ${v.className}`, visitText(v, data.profile.school));
    haptics(res === 'failed' ? 'warning' : 'success');
    setNote(
      res === 'shared' ? 'پنجرهٔ اشتراک‌گذاری باز شد — می‌توانید در پیام‌رسان‌ها و شبکه‌های اجتماعی بفرستید.'
        : res === 'copied' ? 'متن گزارش کپی شد — در پیام‌رسان‌ها بچسبانید.'
        : 'اشتراک‌گذاری در این دستگاه پشتیبانی نمی‌شود.',
    );
  };

  const ratingRow = (item: VisitExtraItem, d: Draft, onDelete?: () => void) => {
    const current = d.ratings[item.id];
    return (
      <View key={item.id} style={{ marginBottom: 14 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 7 }}>
          <T size={13} weight="600" style={{ flex: 1, lineHeight: 21 }}>{item.label}</T>
          {onDelete ? (
            <Pressable onPress={onDelete} hitSlop={8} accessibilityLabel="حذف مورد">
              <Ionicons name="close-circle-outline" size={17} color={theme.danger} />
            </Pressable>
          ) : null}
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {VISIT_SCALE.map((sc, i) => {
            const active = current === i;
            return (
              <Pressable
                key={sc.label}
                onPress={() => setRating(item.id, i)}
                style={{
                  paddingHorizontal: 10, paddingVertical: 7, borderRadius: 11,
                  backgroundColor: active ? sc.color : theme.cardAlt,
                  borderWidth: 1, borderColor: active ? sc.color : theme.border,
                }}
              >
                <T size={11.5} weight={active ? '800' : '600'} color={active ? inkOn(sc.color) : theme.subtext}>{sc.label}</T>
              </Pressable>
            );
          })}
        </Row>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="بازدید کلاس" subtitle="گزارش مشاهدهٔ کلاس و ارزیابی ده‌محوری" onBack={onBack} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {!!note && (
          <Card style={{ marginBottom: 10, backgroundColor: theme.primarySoft, borderColor: theme.primary + '40' }}>
            <Row gap={8}><Ionicons name="information-circle-outline" size={18} color={theme.primary} /><T size={12} color={theme.primary} style={{ flex: 1 }}>{note}</T></Row>
          </Card>
        )}

        <SectionHeader icon="eye-outline" title="گزارش‌های بازدید" subtitle={`${toFa(visits.length)} گزارش ثبت‌شده`} />

        {visits.length === 0 ? (
          <EmptyState
            icon="eye-outline"
            title="هنوز بازدیدی ثبت نشده"
            subtitle="با دکمهٔ + اولین گزارش بازدید از کلاس را بسازید"
            action={<Button label="ثبت بازدید جدید" icon="add" onPress={openNew} />}
          />
        ) : visits.map((v) => (
          <Card key={v.id} style={{ marginBottom: 12 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <T weight="800" size={15}>بازدید از {v.className}</T>
                <T size={11.5} color={theme.muted} style={{ marginTop: 2 }}>
                  {weekDayNameOfKey(v.dateKey)} {shortDateLabel(v.dateKey)} • دبیر: {v.teacherName}
                </T>
              </View>
              <Row gap={12} style={{ alignItems: 'center' }}>
                <Pill label={visitAverageLabel(v)} color={visitAverageColor(v)} bg={theme.cardAlt} />
                <Pressable onPress={() => openEdit(v)} hitSlop={8} accessibilityLabel="ویرایش گزارش بازدید">
                  <Ionicons name="create-outline" size={19} color={theme.accent} />
                </Pressable>
                <Pressable onPress={() => doShare(v)} hitSlop={8} accessibilityLabel="اشتراک‌گذاری گزارش بازدید">
                  <Ionicons name="share-social-outline" size={19} color={theme.primary} />
                </Pressable>
                <Pressable onPress={() => remove(v.id)} hitSlop={8} accessibilityLabel="حذف گزارش بازدید">
                  <Ionicons name="trash-outline" size={19} color={theme.danger} />
                </Pressable>
              </Row>
            </Row>

            {/* خلاصهٔ توزیع امتیازها */}
            {(() => {
              const items = visitItemsOf(v);
              const rated = items.filter((it) => v.ratings[it.id] !== undefined);
              const counts = VISIT_SCALE.map((sc, i) => ({ ...sc, n: rated.filter((it) => v.ratings[it.id] === i).length })).filter((c) => c.n > 0);
              return (
                <>
                  <Row gap={6} style={{ flexWrap: 'wrap', marginBottom: 8 }}>
                    <View style={{ backgroundColor: theme.cardAlt, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <T size={11.5} weight="700" color={theme.subtext}>{toFa(rated.length)} از {toFa(items.length)} مورد ارزیابی شد</T>
                    </View>
                    {counts.map((c) => (
                      <View key={c.label} style={{ backgroundColor: c.bg, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: c.color + '33' }}>
                        <T size={11.5} weight="700" color={c.color}>{c.label} {toFa(c.n)}</T>
                      </View>
                    ))}
                  </Row>
                </>
              );
            })()}

            {/* فهرست مواردی که «نیازمند تذکر» یا «ضعیف» گرفته‌اند */}
            {visitItemsOf(v).filter((it) => v.ratings[it.id] !== undefined && v.ratings[it.id] >= 3).length > 0 && (
              <View style={{ backgroundColor: theme.cardAlt, borderRadius: 11, padding: 9, marginBottom: 8 }}>
                <T size={11.5} weight="700" color={theme.muted} style={{ marginBottom: 4 }}>موارد نیازمند پیگیری</T>
                {visitItemsOf(v).filter((it) => v.ratings[it.id] !== undefined && v.ratings[it.id] >= 3).map((it) => (
                  <Row key={it.id} gap={6} style={{ alignItems: 'flex-start', marginTop: 2 }}>
                    <Ionicons name="alert-circle-outline" size={13} color={VISIT_SCALE[v.ratings[it.id]].color} style={{ marginTop: 2 }} />
                    <T size={11.5} color={theme.subtext} style={{ flex: 1 }}>{it.label}</T>
                    <T size={11.5} weight="700" color={VISIT_SCALE[v.ratings[it.id]].color}>{VISIT_SCALE[v.ratings[it.id]].label}</T>
                  </Row>
                ))}
              </View>
            )}

            {!!v.strengths?.trim() && (
              <View style={{ backgroundColor: '#E7F7EE', borderRadius: 12, padding: 10, marginBottom: 6, borderRightWidth: 3, borderRightColor: '#0F7A41' }}>
                <T size={11.5} weight="800" color="#0B6B3A" style={{ marginBottom: 3 }}>نقاط قوت و کارهای خلاقانه</T>
                <T size={12.5} color="#154D34" style={{ lineHeight: 21 }}>{v.strengths}</T>
              </View>
            )}
            {!!v.improvements?.trim() && (
              <View style={{ backgroundColor: '#FDECEC', borderRadius: 12, padding: 10, borderRightWidth: 3, borderRightColor: '#C22B31' }}>
                <T size={11.5} weight="800" color="#B42318" style={{ marginBottom: 3 }}>این موارد اصلاح شود</T>
                <T size={12.5} color="#7A1D22" style={{ lineHeight: 21 }}>{v.improvements}</T>
              </View>
            )}
          </Card>
        ))}
      </ScrollView>

      <FAB onPress={openNew} label="ثبت بازدید" />

      {/* ---------- فرم بازدید ---------- */}
      <Sheet visible={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'ویرایش گزارش بازدید' : 'گزارش بازدید جدید'}>
        {/* تاریخ بازدید */}
        <T size={12.5} weight="700" color={theme.subtext} style={{ marginBottom: 6 }}>تاریخ بازدید</T>
        <Pressable
          onPress={() => setDateOpen(true)}
          style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 12 }}
        >
          <Row gap={8}>
            <Ionicons name="calendar-outline" size={17} color={theme.primary} />
            <T weight="700" size={14}>{draft ? `${weekDayNameOfKey(draft.dateKey)} ${shortDateLabel(draft.dateKey)}` : ''}</T>
          </Row>
          <T size={11.5} color={theme.muted}>انتخاب از تقویم</T>
        </Pressable>

        {/* کلاس */}
        <T size={12.5} weight="700" color={theme.subtext} style={{ marginBottom: 6 }}>کلاس</T>
        <Dropdown
          options={classOptions}
          value={draft?.classId || ''}
          onChange={(v) => setDraft((d) => (d ? { ...d, classId: v } : d))}
          placeholder="انتخاب کلاس از فهرست مدرسه"
          title="انتخاب کلاس"
        />

        {/* دبیر */}
        <T size={12.5} weight="700" color={theme.subtext} style={{ marginBottom: 6 }}>دبیر مربوطه</T>
        <Dropdown
          options={teacherOptions}
          value={draft?.teacherId || ''}
          onChange={(v) => setDraft((d) => (d ? { ...d, teacherId: v } : d))}
          placeholder="انتخاب دبیر"
          title="انتخاب دبیر"
        />

        <View style={{ backgroundColor: draft ? theme.primarySoft : theme.cardAlt, borderRadius: 12, padding: 10, marginBottom: 14 }}>
          <Row gap={6} style={{ alignItems: 'flex-start' }}>
            <Ionicons name="information-circle-outline" size={15} color={theme.primary} style={{ marginTop: 2 }} />
            <T size={11.5} color={theme.primary} style={{ flex: 1, lineHeight: 20 }}>برای هر مورد یکی از پنج مقیاس را انتخاب کنید: عالی، خوب، متوسط، ضعیف، نیازمند تذکر.</T>
          </Row>
        </View>

        {draft && (
          <>
            <T size={13} weight="800" style={{ marginBottom: 10 }}>ارزیابی موارد</T>
            {allItems(draft).map((it) =>
              draft.customItems.some((c) => c.id === it.id)
                ? ratingRow(it, draft, () => removeCustomItem(it.id))
                : ratingRow(it, draft),
            )}

            {/* افزودن مورد جدید */}
            <View style={{ backgroundColor: theme.card, borderRadius: 14, borderWidth: 1, borderColor: theme.border, padding: 12, marginBottom: 16 }}>
              <T size={12.5} weight="700" style={{ marginBottom: 8 }}>افزودن مورد جدید</T>
              <Field label="عنوان مورد" value={newItem} onChangeText={setNewItem} placeholder="مثلاً استفاده از تخته هوشمند" />
              <Button label="افزودن به فهرست" icon="add-circle-outline" variant="soft" onPress={addCustomItem} />
            </View>

            {/* نقاط قوت — سبز */}
            <View style={{ backgroundColor: '#E7F7EE', borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#BFE8D0' }}>
              <Row gap={6} style={{ marginBottom: 8 }}>
                <Ionicons name="checkmark-circle" size={16} color="#0F7A41" />
                <T size={12.5} weight="800" color="#0B6B3A">نقاط قوت و کارهای خلاقانه</T>
              </Row>
              <Field label="" value={draft.strengths} onChangeText={(t) => setDraft({ ...draft, strengths: t })} placeholder="آنچه خوب بود و ارزش قدردانی دارد…" multiline />
            </View>

            {/* اصلاح — قرمز */}
            <View style={{ backgroundColor: '#FDECEC', borderRadius: 14, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: '#F7C7C9' }}>
              <Row gap={6} style={{ marginBottom: 8 }}>
                <Ionicons name="alert-circle" size={16} color="#C22B31" />
                <T size={12.5} weight="800" color="#B42318">این موارد اصلاح شود</T>
              </Row>
              <Field label="" value={draft.improvements} onChangeText={(t) => setDraft({ ...draft, improvements: t })} placeholder="مواردی که باید اصلاح یا پیگیری شود…" multiline />
            </View>

            <Button label={draft.id ? 'ذخیرهٔ تغییرات' : 'ثبت گزارش بازدید'} icon="save-outline" onPress={save} />
            {draft.id ? (
              <Button
                label="اشتراک‌گذاری متنی گزارش"
                icon="share-social-outline"
                variant="ghost"
                style={{ marginTop: 8 }}
                onPress={() => { const v = visits.find((x) => x.id === draft.id); if (v) doShare(v); }}
              />
            ) : null}
            <Button label="انصراف" icon="close" variant="ghost" style={{ marginTop: 8 }} onPress={() => setDraft(null)} />
          </>
        )}
      </Sheet>

      <DatePickerJalali
        visible={dateOpen}
        value={draft?.dateKey || todayKeyJ()}
        onClose={() => setDateOpen(false)}
        onPick={(k) => setDraft((d) => (d ? { ...d, dateKey: k } : d))}
        title="تاریخ بازدید"
      />
    </View>
  );
}
