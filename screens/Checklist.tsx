import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout } from '../components/ui';
import { useStore, uid, CheckStatus } from '../lib/store';
import { toFa, todayJalali, jalaliKey, formatJalali, toJalali, toGregorian, jWeekDays, jalaliWeekDay } from '../lib/persian';
import { checklistDayReport, itemStatus, nextCheckStatus, setItemStatus } from '../lib/domain/checklist';
import { Confetti, PopCircle, PressableScale, Stagger, useHaptics } from '../components/motion';



export function Checklist({ checklistId, onBack }: { checklistId: string; onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [confetti, setConfetti] = useState(0);
  const haptics = useHaptics();
  // وضعیت هر روز جداست: ۰ = امروز، −۱ = دیروز و …
  const [offset, setOffset] = useState(0);

  const cl = data.checklists.find((c) => c.id === checklistId);

  // روزِ در حال نمایش (شمسی)
  const day = useMemo(() => {
    const [ty, tm, td] = todayJalali();
    const [gy, gm, gd] = toGregorian(ty, tm, td);
    const d = new Date(gy, gm - 1, gd + offset);
    const [jy, jm, jd] = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const wd = jWeekDays[jalaliWeekDay(d.getFullYear(), d.getMonth() + 1, d.getDate())];
    return { key: jalaliKey(jy, jm, jd), label: formatJalali(jy, jm, jd), weekday: wd };
  }, [offset]);

  if (!cl) return null;

  const rec = data.checklistDays?.[day.key]?.[cl.id] || {};
  const done = cl.items.filter((i) => rec[i.id] === 'done').length;
  const fail = cl.items.filter((i) => rec[i.id] === 'fail').length;

  const cycle = (itemId: string) => {
    haptics('light');
    update((d) => {
      const current = itemStatus(d.checklistDays, day.key, checklistId, itemId);
      const nextDays = setItemStatus(d.checklistDays, day.key, checklistId, itemId, nextCheckStatus(current));
      const nextRec = nextDays[day.key]?.[checklistId] || {};
      const allDone = cl.items.length > 0 && cl.items.every((i) => nextRec[i.id] === 'done');
      if (allDone) {
        setTimeout(() => { haptics('success'); setConfetti((n) => n + 1); }, 60);
      }
      return { ...d, checklistDays: nextDays };
    });
  };
  const remove = (itemId: string) => update((d) => ({ ...d, checklists: d.checklists.map((c) => c.id !== checklistId ? c : { ...c, items: c.items.filter((i) => i.id !== itemId) }) }));
  const add = () => {
    if (!text.trim()) return;
    update((d) => ({ ...d, checklists: d.checklists.map((c) => c.id !== checklistId ? c : { ...c, items: [...c.items, { id: uid(), text: text.trim(), status: 'none' }] }) }));
    setText(''); setOpen(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title={cl.name} subtitle={offset === 0 ? 'چک‌لیست امروز' : `چک‌لیست ${day.label}`} onBack={onBack} />
      <Confetti trigger={confetti} colors={[theme.primary, theme.accent, theme.success, theme.warning]} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {/* نوار روز: هر روز وضعیت خودش را دارد */}
        <Card style={{ marginBottom: 12, paddingVertical: 10, paddingHorizontal: 12 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }} gap={8}>
            <Pressable accessibilityLabel="روز قبل" onPress={() => setOffset((v) => v - 1)} hitSlop={8} style={{ paddingHorizontal: 8 }}>
              <Ionicons name="chevron-forward" size={20} color={theme.primary} />
            </Pressable>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <T size={13} weight="800">{offset === 0 ? 'امروز' : day.weekday} · {day.label}</T>
              <T size={10.5} color={theme.muted} style={{ marginTop: 2 }}>وضعیت هر روز جداست؛ تیک دیروز به امروز منتقل نمی‌شود</T>
            </View>
            <Pressable accessibilityLabel="روز بعد" onPress={() => setOffset((v) => Math.min(0, v + 1))} hitSlop={8} style={{ paddingHorizontal: 8, opacity: offset < 0 ? 1 : 0.35 }}>
              <Ionicons name="chevron-back" size={20} color={theme.primary} />
            </Pressable>
          </Row>
          {offset !== 0 && (
            <Button label="برگشت به امروز" icon="today-outline" variant="soft" onPress={() => setOffset(0)} style={{ marginTop: 8 }} />
          )}
        </Card>

        <Row gap={10} style={{ marginBottom: 14 }}>
          <View style={{ flex: 1, backgroundColor: theme.card, borderRadius: 16, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, alignItems: 'center' }}>
            <T weight="800" size={20} color={theme.success}>{toFa(done)}</T><T size={12} color={theme.muted}>انجام‌شده</T>
          </View>
          <View style={{ flex: 1, backgroundColor: theme.card, borderRadius: 16, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, alignItems: 'center' }}>
            <T weight="800" size={20} color={theme.danger}>{toFa(fail)}</T><T size={12} color={theme.muted}>نیازمند پیگیری</T>
          </View>
          <View style={{ flex: 1, backgroundColor: theme.card, borderRadius: 16, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, alignItems: 'center' }}>
            <T weight="800" size={20} color={theme.primary}>{toFa(cl.items.length)}</T><T size={12} color={theme.muted}>کل موارد</T>
          </View>
        </Row>

        {cl.items.length > 0 && done === cl.items.length && (
          <Stagger index={0} style={{ marginBottom: 12 }}>
            <Card style={{ borderRadius: 16, padding: 12, backgroundColor: theme.success + '14', borderColor: theme.success + '40' }}>
              <Row gap={8} style={{ alignItems: 'center' }}>
                <Ionicons name="trophy" size={18} color={theme.success} />
                <T size={12.5} weight="800" color={theme.success} style={{ flex: 1 }}>همهٔ موارد انجام شد — کار امروز تمام است 🎉</T>
              </Row>
            </Card>
          </Stagger>
        )}

        <T size={12} color={theme.muted} style={{ marginBottom: 10 }}>برای تغییر وضعیت روی دایرهٔ سمت راست بزنید: خالی ← تیک سبز ← ضربدر قرمز</T>

        {cl.items.length === 0 ? (
          <EmptyState icon="checkbox-outline" title="موردی ثبت نشده" subtitle="با دکمه + مورد جدید اضافه کنید" />
        ) : cl.items.map((it, idx) => {
          const st: CheckStatus = rec[it.id] || 'none';
          const border = st === 'done' ? theme.success : st === 'fail' ? theme.danger : theme.border;
          const bg = st === 'done' ? theme.success : st === 'fail' ? theme.danger : 'transparent';
          return (
            <Stagger key={it.id} index={idx} step={40}>
            <Card
              style={{
                marginBottom: 10,
                paddingVertical: 13,
                borderRightWidth: 4,
                borderRightColor: st === 'none' ? theme.border : border,
                backgroundColor: st === 'done' ? theme.success + '08' : st === 'fail' ? theme.danger + '08' : theme.card,
              }}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <Pressable onPress={() => cycle(it.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`تغییر وضعیت ${it.text}`}>
                  <PopCircle active={st !== 'none'} style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: border, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                    {st === 'done' && <Ionicons name="checkmark" size={20} color="#fff" />}
                    {st === 'fail' && <Ionicons name="close" size={20} color="#fff" />}
                  </PopCircle>
                </Pressable>
                <View style={{ flex: 1, marginHorizontal: 12 }}>
                  <Row gap={8}>
                    <T size={12.5} weight="700" color={theme.muted}>{toFa(idx + 1)}.</T>
                    <T weight="600" style={{ flex: 1, lineHeight: 22 }} color={st === 'done' ? theme.subtext : theme.text}>{it.text}</T>
                  </Row>
                </View>
                <Pressable onPress={() => remove(it.id)} hitSlop={8}><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
              </Row>
            </Card>
            </Stagger>
          );
        })}
      </ScrollView>
      <FAB onPress={() => { setText(''); setOpen(true); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="افزودن مورد جدید">
        <Field label="عنوان مورد" value={text} onChangeText={setText} placeholder="مثلاً بررسی روشنایی کلاس‌ها" multiline />
        <Button label="افزودن" icon="add" onPress={add} />
      </Sheet>
    </View>
  );
}
