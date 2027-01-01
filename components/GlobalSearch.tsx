/**
 * جست‌وجوی سراسری — نسخهٔ دقیق (پاسخ به ایراد «امتحان را می‌زنم چیزی پیدا نمی‌کند»).
 *
 * دو لایه نتیجه دارد:
 *   ۱) «بخش‌ها»: هر ۲۱ صفحه با مترادف‌ها ایندکس شده است (امتحان = آزمون =
 *      ارزشیابی، مالی = حسابداری = درآمد/هزینه …). یک ضربه، همان صفحه را باز می‌کند.
 *   ۲) «داده‌ها»: دانش‌آموز، پرسنل، امتحان، جلسه، برنامهٔ درسی، مالی، چک‌لیست،
 *      شورا، بازدید، رویداد، سند، لینک، قالب پیام — با فیلدهای بیشتر.
 * اعداد فارسی/عربی و شکل‌های ی/ک یکسان می‌شوند تا «۱۲۳» و «123» یکی باشند.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { useStore, roleMeta } from '../lib/store';
import { useTheme } from './kit/hooks';
import { T } from './kit/typography';
import { toFa } from '../lib/persian';
import { matchPages, normalizeFa, PageEntry, SearchTarget } from '../lib/searchIndex';

export type { SearchTarget };

type Hit = {
  id: string;
  kind: string;
  title: string;
  sub: string;
  icon: string;
  color: string;
  target: SearchTarget;
};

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

  const pages = useMemo(() => matchPages(q), [q]);

  const hits = useMemo<Hit[]>(() => {
    const needle = normalizeFa(q);
    if (needle.length < 2) return [];
    const out: Hit[] = [];
    const has = (...parts: (string | number | undefined | null)[]) =>
      parts.some((p) => p != null && String(p).length > 0 && normalizeFa(String(p)).includes(needle));
    const push = (h: Hit) => {
      if (out.length < 60) out.push(h);
    };
    const catName = (id: string) =>
      (data.incomeCategories || []).find((c) => c.id === id)?.name || (data.expenseCategories || []).find((c) => c.id === id)?.name || '';

    // — دانش‌آموزان —
    (data.classes || []).forEach((c) => {
      if (has(c.name, c.grade)) {
        push({ id: `cl-${c.id}`, kind: 'کلاس', title: c.name, sub: `${toFa(c.students.length)} دانش‌آموز`, icon: 'school-outline', color: theme.primary, target: { screen: 'People' } });
      }
      (c.students || []).forEach((s) => {
        if (has(s.name, s.fatherName, s.parentPhone, s.nationalId, c.name)) {
          const extra = [c.name, s.fatherName ? `فرزند ${s.fatherName}` : '', s.parentPhone || ''].filter(Boolean).join(' · ');
          push({ id: `st-${s.id}`, kind: 'دانش‌آموز', title: s.name, sub: extra, icon: 'person-outline', color: theme.primary, target: { screen: 'People', params: { tab: 'students', classId: c.id, studentId: s.id } } });
        }
      });
    });

    // — پرسنل —
    (data.teachers || []).forEach((t) => {
      const role = roleMeta(t.role).label;
      if (has(t.name, t.subject, t.phone, role, t.role, t.personnelCode, t.nationalId)) {
        push({ id: `th-${t.id}`, kind: 'پرسنل', title: t.name, sub: [t.subject, role].filter(Boolean).join(' · '), icon: 'id-card-outline', color: theme.accent, target: { screen: 'People', params: { tab: 'teachers' } } });
      }
    });

    // — امتحانات —
    (data.exams || []).forEach((e) => {
      if (has(e.subject, e.className, e.type, e.date, e.year, 'امتحان', 'آزمون') && (has(e.subject, e.className, e.type, e.date) || normalizeFa('امتحان').startsWith(needle) || normalizeFa('آزمون').includes(needle))) {
        push({ id: `ex-${e.id}`, kind: 'امتحان', title: `${e.subject} — ${e.className}`, sub: [e.date, e.time, e.type].filter(Boolean).join(' · '), icon: 'document-text-outline', color: theme.success, target: { screen: 'Exams' } });
      }
    });

    // — برنامهٔ کلاسی (در‌وس و دبیر) —
    (data.schedule || []).forEach((it: any) => {
      if (has(it.subject, it.className, it.teacher, it.room)) {
        push({ id: `sc-${it.id}`, kind: 'برنامهٔ کلاسی', title: it.subject || 'درس', sub: [it.className, it.teacher].filter(Boolean).join(' · '), icon: 'calendar-number-outline', color: theme.primary, target: { screen: 'Schedule' } });
      }
    });

    // — جلسات با اولیا —
    (data.meetings || []).forEach((m) => {
      if (has(m.topic, m.student, m.parent, m.className, m.notes)) {
        push({ id: `mt-${m.id}`, kind: 'جلسه با اولیا', title: m.topic || m.student, sub: [m.student, m.date].filter(Boolean).join(' · '), icon: 'chatbubbles-outline', color: theme.warning, target: { screen: 'Meetings' } });
      }
    });

    // — برنامه‌ریزی —
    (data.plans || []).forEach((p) => {
      if (has(p.title, p.note, p.assigneeName, p.evalNote)) {
        push({ id: `pl-${p.id}`, kind: 'کار برنامه‌ریزی', title: p.title, sub: [p.dueDate, p.assigneeName].filter(Boolean).join(' · '), icon: 'albums-outline', color: theme.primary, target: { tab: 2 } });
      }
    });

    // — مالی —
    [...(data.receipts || []).map((r: any) => ({ ...r, __k: 'درآمد' })), ...(data.payments || []).map((p: any) => ({ ...p, __k: 'هزینه' }))].forEach((d: any) => {
      if (has(d.title, d.note, d.invoiceNo, d.amount, catName(d.categoryId), d.dateKey)) {
        const amount = typeof d.amount === 'number' ? `${toFa(d.amount.toLocaleString('en-US'))} تومان` : '';
        push({ id: `doc-${d.id}`, kind: `مالی — ${d.__k}`, title: d.title || 'سند مالی', sub: [amount, catName(d.categoryId), d.dateKey].filter(Boolean).join(' · '), icon: 'cash-outline', color: theme.success, target: { tab: 3 } });
      }
    });
    (data.contributions || []).forEach((c) => {
      if (has(c.note, c.amount)) {
        push({ id: `cb-${c.id}`, kind: 'کمک مالی', title: c.note || 'کمک مالی', sub: [toFa(c.amount), c.dateKey].filter(Boolean).join(' · '), icon: 'heart-outline', color: theme.accent, target: { tab: 3 } });
      }
    });

    // — چک‌لیست‌ها —
    (data.checklists || []).forEach((cl) => {
      if (has(cl.name)) {
        push({ id: `cl-${cl.id}`, kind: 'چک‌لیست', title: cl.name, sub: `${toFa((cl.items || []).length)} مورد`, icon: 'checkbox-outline', color: theme.primary, target: { screen: 'Checklist', params: { id: cl.id } } });
      }
      (cl.items || []).forEach((it) => {
        if (has(it.text)) {
          push({ id: `cli-${it.id}`, kind: 'آیتم چک‌لیست', title: it.text, sub: cl.name, icon: 'ellipse-outline', color: theme.muted, target: { screen: 'Checklist', params: { id: cl.id } } });
        }
      });
    });

    // — شوراها و صورت‌جلسه —
    (data.councils || []).forEach((c: any) => {
      if (has(c.name, c.members)) {
        push({ id: `co-${c.id}`, kind: 'شورا', title: c.name, sub: `${toFa((c.sessions || []).length)} جلسه`, icon: 'megaphone-outline', color: theme.accent, target: { screen: 'Councils' } });
      }
      (c.sessions || []).forEach((s: any) => {
        if (has(s.date, s.topic, s.notes)) {
          push({ id: `cs-${s.id}`, kind: 'صورت‌جلسه', title: s.topic || c.name, sub: s.date || c.name, icon: 'document-outline', color: theme.accent, target: { screen: 'Councils' } });
        }
      });
    });

    // — بازدیدها —
    (data.visits || []).forEach((v) => {
      if (has(v.name, v.reason, v.date)) {
        push({ id: `vi-${v.id}`, kind: 'بازدید', title: v.name, sub: [v.reason, v.date].filter(Boolean).join(' · '), icon: 'eye-outline', color: theme.warning, target: { screen: 'Visits' } });
      }
    });
    (data.classVisits || []).forEach((cv: any) => {
      if (has(cv.className, cv.teacherName, cv.strengths, cv.improvements, cv.dateKey)) {
        push({ id: `cv-${cv.id}`, kind: 'بازدید کلاس', title: `${cv.className} — ${cv.teacherName}`, sub: cv.dateKey || '', icon: 'eye-outline', color: theme.warning, target: { screen: 'Visits' } });
      }
    });

    // — تقویم —
    (data.events || []).forEach((e) => {
      if (has(e.title, e.dateKey)) {
        push({ id: `ev-${e.id}`, kind: e.type === 'alarm' ? 'آلارم' : e.type === 'holiday' ? 'تعطیلی' : 'رویداد', title: e.title, sub: [e.dateKey, e.time].filter(Boolean).join(' · '), icon: 'calendar-outline', color: theme.primary, target: { tab: 4 } });
      }
    });

    // — اسناد و لینک‌ها و پیام‌ها —
    (data.documents || []).forEach((d: any) => {
      if (has(d.title, d.category, d.summary)) {
        push({ id: `dc-${d.id}`, kind: 'سند', title: d.title, sub: [d.category, d.updated].filter(Boolean).join(' · '), icon: 'folder-open-outline', color: theme.primary, target: { screen: 'Documents' } });
        (d.sections || []).forEach((sec: any) => {
          if (has(sec.title, sec.body)) {
            push({ id: `ds-${sec.id}`, kind: 'بخش سند', title: sec.title, sub: d.title, icon: 'document-outline', color: theme.muted, target: { screen: 'Documents' } });
          }
        });
      }
    });
    (data.links || []).forEach((l) => {
      if (has(l.title, l.url)) {
        push({ id: `ln-${l.id}`, kind: 'لینک', title: l.title, sub: l.url, icon: 'link-outline', color: theme.accent, target: { screen: 'Links' } });
      }
    });
    (data.sms || []).forEach((s) => {
      if (has(s.title, s.body)) {
        push({ id: `sm-${s.id}`, kind: 'قالب پیام', title: s.title, sub: (s.body || '').slice(0, 60), icon: 'chatbox-ellipses-outline', color: theme.success, target: { screen: 'Sms' } });
      }
    });

    return out;
  }, [q, data, theme]);

  if (!visible) return null;

  const nothing = q.trim().length >= 2 && pages.length === 0 && hits.length === 0;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(10,26,28,0.45)', alignItems: 'center', paddingTop: 64, paddingHorizontal: 14 }} onPress={onClose}>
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
              placeholder="بخش، دانش‌آموز، امتحان، جلسه، سند مالی…"
              placeholderTextColor={theme.muted}
              accessibilityLabel="جست‌وجوی سراسری"
              style={{ flex: 1, fontFamily: 'Vazirmatn', fontSize: 14.5, color: theme.text, textAlign: 'right', paddingVertical: 6, minHeight: 44, outlineStyle: 'none' as any }}
            />
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="بستن جست‌وجو" style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={17} color={theme.subtext} />
            </Pressable>
          </View>

          {q.trim().length < 2 ? (
            <View style={{ padding: 18 }}>
              <T size={12.5} color={theme.subtext} style={{ lineHeight: 21 }}>
                دو حرف کافی است: نام دانش‌آموز، عنوان جلسه، درس، یا نام یک بخش («امتحان»، «مالی»، «چک‌لیست»، «شورا»…).
              </T>
              <T size={11.5} color={theme.muted} style={{ marginTop: 8 }}>
                میان‌بر: Ctrl/⌘ + K
              </T>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 430 }} keyboardShouldPersistTaps="handled">
              {pages.length > 0 && (
                <View>
                  <T size={11.5} weight="800" color={theme.muted} style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 }}>رفتن به بخش</T>
                  {pages.map(({ page, why }) => (
                    <Pressable
                      key={page.key}
                      accessibilityRole="button"
                      accessibilityLabel={`بخش ${page.title}`}
                      onPress={() => { onClose(); onOpen(page.target); }}
                      style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? theme.cardAlt : 'transparent' })}
                    >
                      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={page.icon as any} size={19} color={theme.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={13} weight="800" numberOfLines={1}>{page.title}</T>
                        <T size={11.5} color={theme.subtext} numberOfLines={1} style={{ marginTop: 2 }}>{page.sub}</T>
                      </View>
                      <T size={11.5} color={theme.muted}>{why}</T>
                      <Ionicons name="return-down-back" size={15} color={theme.primary} />
                    </Pressable>
                  ))}
                </View>
              )}

              {hits.length > 0 && (
                <View>
                  <T size={11.5} weight="800" color={theme.muted} style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 }}>داده‌ها</T>
                  {hits.map((h) => (
                    <Pressable
                      key={h.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${h.kind}: ${h.title}`}
                      onPress={() => { onClose(); onOpen(h.target); }}
                      style={({ pressed }) => ({ flexDirection: 'row-reverse', alignItems: 'center', gap: 11, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: pressed ? theme.cardAlt : 'transparent' })}
                    >
                      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={h.icon as any} size={17} color={h.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T size={12.5} weight="700" numberOfLines={1}>{h.title}</T>
                        <T size={11.5} color={theme.subtext} numberOfLines={1} style={{ marginTop: 2 }}>
                          {h.kind}{h.sub ? ` • ${h.sub}` : ''}
                        </T>
                      </View>
                      <Ionicons name="chevron-back" size={15} color={theme.muted} />
                    </Pressable>
                  ))}
                </View>
              )}

              {nothing && (
                <View style={{ padding: 20 }}>
                  <T size={12.5} color={theme.subtext} style={{ lineHeight: 21 }}>
                    چیزی پیدا نشد. می‌توانی نام بخش را بنویسی (مثلاً «امتحان»، «مالی»، «حضور») یا بخشی از نام دانش‌آموز/عنوان جلسه را.
                  </T>
                </View>
              )}
              <View style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
                <T size={11.5} color={theme.muted}>{toFa(pages.length)} بخش · {toFa(hits.length)} نتیجه</T>
              </View>
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
