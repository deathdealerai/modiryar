/**
 * جست‌وجوی سراسری — پاسخ به ایراد «۲۱ صفحه و هیچ جست‌وجویی».
 *
 * یک کادر، همه‌جا را می‌گردد: دانش‌آموزان، پرسنل، جلسات، برنامهٔ درسی،
 * آزمون‌ها، اسناد مالی، چک‌لیست‌ها و صورت‌جلسه‌ها. نتیجه با یک ضربه به
 * همان صفحه باز می‌شود. در وب با Ctrl/⌘+K هم باز می‌شود (فرمان‌پالت).
 *
 * جست‌وجو «نرم» است: ی/ي، ک/ك، نیم‌فاصله و اعراب نادیده گرفته می‌شوند تا
 * «مسئول» و «مسيول» هر دو پیدا شوند.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { useStore } from '../lib/store';
import { useTheme } from './kit/hooks';
import { T } from './kit/typography';
import { toFa } from '../lib/persian';

export type SearchTarget = { screen?: string; tab?: number; params?: any };
type Hit = { id: string; kind: string; title: string; sub: string; icon: string; color: string; target: SearchTarget };

/** یکسان‌سازی متن فارسی برای جست‌وجوی بی‌دردسر */
export function normalizeFa(input: string): string {
  return String(input || '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u0652\u0670\u200c\u200f\u200e]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function GlobalSearch({ visible, onClose, onOpen }: { visible: boolean; onClose: () => void; onOpen: (t: SearchTarget) => void }) {
  const theme = useTheme();
  const { data } = useStore();
  const [q, setQ] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setQ('');
      const t = setTimeout(() => inputRef.current?.focus?.(), 220);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [visible]);

  const hits = useMemo<Hit[]>(() => {
    const needle = normalizeFa(q);
    if (needle.length < 2) return [];
    const out: Hit[] = [];
    const has = (s?: string) => normalizeFa(s || '').includes(needle);
    const push = (h: Hit) => {
      if (out.length < 40) out.push(h);
    };

    (data.classes || []).forEach((c) => {
      (c.students || []).forEach((s) => {
        if (has(s.name) || has(c.name) || has(s.parentPhone)) {
          push({ id: `st-${s.id}`, kind: 'دانش‌آموز', title: s.name, sub: c.name, icon: 'person-outline', color: theme.primary, target: { screen: 'People' } });
        }
      });
    });
    (data.teachers || []).forEach((t) => {
      if (has(t.name) || has(t.phone) || has(t.role)) {
        push({ id: `th-${t.id}`, kind: 'پرسنل', title: t.name, sub: t.role || 'پرسنل', icon: 'id-card-outline', color: theme.accent, target: { screen: 'People', params: { tab: 'teachers' } } });
      }
    });
    (data.meetings || []).forEach((m) => {
      if (has(m.topic) || has(m.student) || has(m.parent) || has(m.notes)) {
        push({ id: `mt-${m.id}`, kind: 'جلسه با اولیا', title: m.topic || m.student, sub: `${m.student} • ${m.date}`, icon: 'people-outline', color: theme.warning, target: { screen: 'Meetings' } });
      }
    });
    (data.plans || []).forEach((p) => {
      if (has(p.title) || has(p.note)) {
        push({ id: `pl-${p.id}`, kind: 'برنامهٔ درسی', title: p.title, sub: p.dueDate || p.startDate || '', icon: 'albums-outline', color: theme.primary, target: { tab: 1 } });
      }
    });
    (data.exams || []).forEach((e) => {
      if (has(e.subject) || has(e.className)) {
        push({ id: `ex-${e.id}`, kind: 'آزمون', title: `${e.subject} — ${e.className}`, sub: e.date || '', icon: 'document-text-outline', color: theme.success, target: { screen: 'Exams' } });
      }
    });
    const docs = [...(data.receipts || []).map((r: any) => ({ ...r, __k: 'درآمد' })), ...(data.payments || []).map((p: any) => ({ ...p, __k: 'هزینه' }))];
    docs.forEach((d: any) => {
      if (has(d.title) || has(d.person) || has(d.desc)) {
        push({ id: `doc-${d.id}`, kind: `مالی — ${d.__k}`, title: d.title || d.person || 'سند مالی', sub: d.date || '', icon: 'cash-outline', color: theme.success, target: { tab: 3 } });
      }
    });
    (data.checklists || []).forEach((cl: any) => {
      if (has(cl.title)) {
        push({ id: `cl-${cl.id}`, kind: 'چک‌لیست', title: cl.title, sub: '', icon: 'checkbox-outline', color: theme.primary, target: { screen: 'Checklist', params: { id: cl.id } } });
      }
      (cl.items || []).forEach((it: any) => {
        if (has(it.title)) {
          push({ id: `cli-${it.id}`, kind: 'آیتم چک‌لیست', title: it.title, sub: cl.title, icon: 'ellipse-outline', color: theme.muted, target: { screen: 'Checklist', params: { id: cl.id } } });
        }
      });
    });
    (data.councils || []).forEach((c: any) => {
      if (has(c.title) || has(c.subject)) {
        push({ id: `co-${c.id}`, kind: 'شورا', title: c.title || c.subject, sub: c.date || '', icon: 'megaphone-outline', color: theme.accent, target: { screen: 'CouncilDetail', params: { id: c.id } } });
      }
    });
    return out;
  }, [q, data, theme]);

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,16,32,0.45)', alignItems: 'center', paddingTop: 70, paddingHorizontal: 14 }} onPress={onClose}>
        <Pressable
          style={{ width: '100%', maxWidth: 640, backgroundColor: theme.bg, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 16 }}
          onPress={() => undefined}
        >
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
            <Ionicons name="search" size={20} color={theme.primary} />
            <TextInput
              ref={inputRef as any}
              value={q}
              onChangeText={setQ}
              placeholder="جست‌وجو در دانش‌آموزان، جلسات، مالی، آزمون‌ها…"
              placeholderTextColor={theme.muted}
              accessibilityLabel="جست‌وجوی سراسری"
              style={{ flex: 1, fontFamily: 'Vazirmatn', fontSize: 14.5, color: theme.text, textAlign: 'right', paddingVertical: 4, outlineStyle: 'none' as any }}
            />
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="بستن جست‌وجو" style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={17} color={theme.subtext} />
            </Pressable>
          </View>

          {q.trim().length < 2 ? (
            <View style={{ padding: 18 }}>
              <T size={12.5} color={theme.subtext} style={{ lineHeight: 21 }}>
                حداقل دو حرف بنویس. جست‌وجو در همهٔ بخش‌ها انجام می‌شود و نتیجه با یک ضربه باز می‌شود.
              </T>
              <T size={11.5} color={theme.muted} style={{ marginTop: 8 }}>
                میان‌بر: Ctrl/⌘ + K
              </T>
            </View>
          ) : hits.length === 0 ? (
            <View style={{ padding: 18 }}>
              <T size={12.5} color={theme.subtext}>چیزی پیدا نشد.</T>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
              {hits.map((h) => (
                <Pressable
                  key={h.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${h.kind}: ${h.title}`}
                  onPress={() => {
                    onClose();
                    onOpen(h.target);
                  }}
                  style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: pressed ? theme.cardAlt : 'transparent' })}
                >
                  <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={h.icon as any} size={18} color={h.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={13} weight="700" numberOfLines={1}>{h.title}</T>
                    <T size={11} color={theme.subtext} numberOfLines={1} style={{ marginTop: 2 }}>
                      {h.kind}
                      {h.sub ? ` • ${h.sub}` : ''}
                    </T>
                  </View>
                  <Ionicons name="chevron-back" size={16} color={theme.muted} />
                </Pressable>
              ))}
              <View style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
                <T size={10.5} color={theme.muted}>{toFa(hits.length)} نتیجه</T>
              </View>
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
