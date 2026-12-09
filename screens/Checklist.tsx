import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout } from '../components/ui';
import { useStore, uid, CheckStatus } from '../lib/store';
import { toFa } from '../lib/persian';
import { Confetti, PopCircle, PressableScale, Stagger, useHaptics } from '../components/motion';

const nextStatus = (s: CheckStatus): CheckStatus => (s === 'none' ? 'done' : s === 'done' ? 'fail' : 'none');

export function Checklist({ checklistId, onBack }: { checklistId: string; onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth } = useLayout();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [confetti, setConfetti] = useState(0);
  const haptics = useHaptics();

  const cl = data.checklists.find((c) => c.id === checklistId);
  if (!cl) return null;

  const done = cl.items.filter((i) => i.status === 'done').length;
  const fail = cl.items.filter((i) => i.status === 'fail').length;

  const cycle = (itemId: string) => {
    haptics('light');
    update((d) => {
      const next = { ...d, checklists: d.checklists.map((c) => c.id !== checklistId ? c : { ...c, items: c.items.map((i) => i.id === itemId ? { ...i, status: nextStatus(i.status) } : i) }) };
      const target = next.checklists.find((c) => c.id === checklistId);
      const allDone = !!target && target.items.length > 0 && target.items.every((i) => i.status === 'done');
      if (allDone) {
        setTimeout(() => { haptics('success'); setConfetti((n) => n + 1); }, 60);
      }
      return next;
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
      <Header title={cl.name} subtitle="چک لیست امروز" onBack={onBack} />
      <Confetti trigger={confetti} colors={[theme.primary, theme.accent, theme.success, theme.warning]} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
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
          const border = it.status === 'done' ? theme.success : it.status === 'fail' ? theme.danger : theme.border;
          const bg = it.status === 'done' ? theme.success : it.status === 'fail' ? theme.danger : 'transparent';
          return (
            <Stagger key={it.id} index={idx} step={40}>
            <Card
              style={{
                marginBottom: 10,
                paddingVertical: 13,
                borderRightWidth: 4,
                borderRightColor: it.status === 'none' ? theme.border : border,
                backgroundColor: it.status === 'done' ? theme.success + '08' : it.status === 'fail' ? theme.danger + '08' : theme.card,
              }}
            >
              <Row style={{ justifyContent: 'space-between' }}>
                <Pressable onPress={() => cycle(it.id)} hitSlop={10}>
                  <PopCircle active={it.status !== 'none'} style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: border, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                    {it.status === 'done' && <Ionicons name="checkmark" size={20} color="#fff" />}
                    {it.status === 'fail' && <Ionicons name="close" size={20} color="#fff" />}
                  </PopCircle>
                </Pressable>
                <View style={{ flex: 1, marginHorizontal: 12 }}>
                  <Row gap={8}>
                    <T size={12.5} weight="700" color={theme.muted}>{toFa(idx + 1)}.</T>
                    <T weight="600" style={{ flex: 1, lineHeight: 22 }} color={it.status === 'done' ? theme.subtext : theme.text}>{it.text}</T>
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
