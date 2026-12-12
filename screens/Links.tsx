import React, { useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, FAB, Sheet, Field, Button, EmptyState, useTheme, useLayout, SectionHeader, SearchField } from '../components/ui';
import { openExternalUrl } from '../lib/security/urls';
import { useStore, uid, LinkItem } from '../lib/store';

export function Links({ onBack }: { onBack: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const { contentWidth, gutter } = useLayout();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [form, setForm] = useState<LinkItem>({ id: '', title: '', url: '', icon: 'link-outline' });

  const filtered = useMemo(() => {
    const s = q.trim();
    return s ? data.links.filter((l) => `${l.title} ${l.url}`.includes(s)) : data.links;
  }, [data.links, q]);

  const save = () => { if (!form.title.trim() || !form.url.trim()) return; update((d) => ({ ...d, links: [...d.links, { ...form, id: uid() }] })); setOpen(false); };
  const remove = (id: string) => update((d) => ({ ...d, links: d.links.filter((e) => e.id !== id) }));
  // نشانی بی‌طرح با https تکمیل می‌شود و طرح‌های ناامن باز نمی‌شوند
  const go = (url: string) => openExternalUrl(url);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="پیوندها" subtitle="دسترسی سریع به سامانه‌ها" onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        <SearchField value={q} onChangeText={setQ} placeholder="جستجوی عنوان یا نشانی" />
        {filtered.length === 0 ? (
          <EmptyState icon="link-outline" title={q ? 'نتیجه‌ای پیدا نشد' : 'پیوندی ثبت نشده'} subtitle={q ? 'عبارت دیگری را امتحان کنید' : 'با دکمه + سامانهٔ پرکاربردت را اضافه کن'} />
        ) : (
          <>
            <SectionHeader icon="apps-outline" title="سامانه‌ها" subtitle={`${data.links.length} پیوند`} />
            {filtered.map((l) => (
              <Card key={l.id} accessibilityLabel={`بازکردن ${l.title}`} style={{ marginBottom: 10, paddingVertical: 12 }} onPress={() => go(l.url)}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={12} style={{ flex: 1 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={(l.icon || 'link-outline') as any} size={19} color={theme.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="700" numberOfLines={1}>{l.title}</T>
                      <T size={12} color={theme.muted} numberOfLines={1} style={{ marginTop: 2 }}>{l.url}</T>
                    </View>
                  </Row>
                  <Row gap={12}>
                    <Ionicons name="open-outline" size={20} color={theme.primary} />
                    <Pressable onPress={() => remove(l.id)} hitSlop={10} accessibilityLabel="حذف"><Ionicons name="trash-outline" size={19} color={theme.danger} /></Pressable>
                  </Row>
                </Row>
              </Card>
            ))}
          </>
        )}
      </ScrollView>
      <FAB onPress={() => { setForm({ id: '', title: '', url: '', icon: 'link-outline' }); setOpen(true); }} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="پیوند جدید">
        <Field label="عنوان" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} />
        <Field label="آدرس (URL)" value={form.url} onChangeText={(t) => setForm({ ...form, url: t })} placeholder="https://..." keyboardType="url" />
        <Button label="ذخیره" icon="save-outline" onPress={save} />
      </Sheet>
    </View>
  );
}
