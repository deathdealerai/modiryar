/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/**
 * «تهیهٔ گزارش حضور و غیاب» — یک شیت مشترک برای دو جا:
 *   • صفحهٔ حضور و غیاب → پیش‌فرض «همین پایه» (همان کلاسی که انتخاب شده)
 *   • صفحهٔ تقویم → پیش‌فرض «کل مدرسه»
 *
 * متن آمادهٔ ارسال شامل نام مدرسه، نام مدیر، **نام پایه** و بازهٔ گزارش است.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '../lib/icons';
import { inkOn } from '../lib/theme';
import { T, Card, Row, Button, Sheet, useTheme } from './ui';
import { DateField } from './Fields';
import { useStore } from '../lib/store';
import { todayJalali, jalaliKey, toFa } from '../lib/persian';
import { shareText } from '../lib/share';
import { exportPdfDoc, type PdfExportMode } from '../lib/reportPdf';
import { attendanceDoc } from '../lib/reportDocs';
import {
  rangeFor,
  rangeLabel,
  summarizeAttendance,
  absentLateByClass,
  buildAttendanceReportText,
  type RangeMode,
  type ReportScope,
} from '../lib/domain/attendanceReport';

const STATUS_ROWS: { key: 'present' | 'absent' | 'late'; label: string; color: string }[] = [
  { key: 'present', label: 'حاضر', color: '#16A34A' },
  { key: 'absent', label: 'غایب', color: '#DC2626' },
  { key: 'late', label: 'تأخیر', color: '#E5A50A' },
];

export function AttendanceReportSheet({
  visible,
  onClose,
  classId,
  defaultScope = 'class',
}: {
  visible: boolean;
  onClose: () => void;
  /** پایهٔ فعال صفحه (برای دامنهٔ «همین پایه») */
  classId?: string;
  defaultScope?: 'class' | 'school';
}) {
  const theme = useTheme();
  const { data } = useStore();
  const todayKey = useMemo(() => {
    const [y, m, d] = todayJalali();
    return jalaliKey(y, m, d);
  }, []);

  const [scopeKind, setScopeKind] = useState<'class' | 'school'>(defaultScope);
  const [scopeClassId, setScopeClassId] = useState<string>(classId || data.classes[0]?.id || '');
  const [mode, setMode] = useState<RangeMode>('day');
  const [anchor, setAnchor] = useState(todayKey);
  const [to, setTo] = useState(todayKey);
  const [msg, setMsg] = useState('');
  /** نام غایب‌ها و تأخیردارها در متن گزارش بیاید یا فقط آمار */
  const [withNames, setWithNames] = useState(true);

  // هر بار باز شدن: دامنه و بازه به وضعیت پیش‌فرض برگردد
  useEffect(() => {
    if (!visible) return;
    setScopeKind(defaultScope);
    setScopeClassId(classId || data.classes[0]?.id || '');
    setMode('day');
    setAnchor(todayKey);
    setTo(todayKey);
    setMsg('');
    setWithNames(true);
  }, [visible, defaultScope, classId, todayKey, data.classes]);

  const range = useMemo(() => rangeFor(mode, anchor, to), [mode, anchor, to]);

  const summary = useMemo(
    () =>
      summarizeAttendance(
        data.attendance,
        range,
        data.classes.map((c) => ({ id: c.id, name: c.name, studentIds: c.students.map((st) => st.id) })),
      ),
    [data.attendance, data.classes, range],
  );

  const activeClass = data.classes.find((c) => c.id === scopeClassId);
  const scope: ReportScope =
    scopeKind === 'class' && scopeClassId
      ? { kind: 'class', classId: scopeClassId, className: activeClass?.name }
      : { kind: 'school' };

  // نام غایب‌ها و تأخیردارها، به تفکیک پایه (هر دانش‌آموز یک‌بار + تعداد روز)
  const nameGroups = useMemo(
    () =>
      absentLateByClass(
        data.attendance,
        range,
        data.classes.map((c) => ({ id: c.id, name: c.name, studentIds: c.students.map((st) => st.id) })),
        data.classes.flatMap((c) => c.students.map((st) => ({ id: st.id, name: st.name }))),
      ),
    [data.attendance, data.classes, range],
  );
  const scopedNames = scopeKind === 'class' ? nameGroups.filter((g) => g.classId === scopeClassId) : nameGroups;

  const reportText = useMemo(
    () =>
      buildAttendanceReportText(summary, {
        school: data.profile.school,
        manager: data.profile.manager,
        mode,
        scope,
        names: nameGroups,
        withNames,
      }),
    [summary, data.profile.school, data.profile.manager, mode, scope, nameGroups, withNames],
  );

  const share = async () => {
    const res = await shareText('گزارش حضور و غیاب', reportText);
    setMsg(res === 'shared' ? 'گزارش برای اشتراک‌گذاری باز شد.' : res === 'copied' ? 'متن گزارش کپی شد؛ در پیام‌رسان بچسبانید.' : 'اشتراک‌گذاری ممکن نشد.');
  };

  /**
   * PDF واقعی: اول در حافظهٔ دستگاه ذخیره می‌شود، بعد (در حالت چاپ) پنجرهٔ چاپ باز می‌شود.
   * متن آمادهٔ اشتراک دست‌نخورده می‌ماند — کاربر هر دو را دارد.
   */
  const [pdfBusy, setPdfBusy] = useState<PdfExportMode | null>(null);
  const makePdf = async (pdfMode: PdfExportMode) => {
    if (pdfBusy) return;
    setPdfBusy(pdfMode);
    const doc = attendanceDoc(summary, {
      info: { school: data.profile.school, manager: data.profile.manager, academicYear: data.academicYear },
      mode,
      scope,
      names: nameGroups,
      withNames,
    });
    const res = await exportPdfDoc(doc, `gozaresh-huzur-${range.from}_${range.to}`, pdfMode, { brand: data.profile.school });
    setPdfBusy(null);
    setMsg(
      res === 'saved'
        ? 'PDF ساخته و در حافظهٔ دستگاه ذخیره شد (پوشهٔ «گزارش‌ها» یا پوشهٔ انتخابی شما).'
        : res === 'shared'
          ? 'PDF ساخته شد و پنجرهٔ اشتراک‌گذاری باز شد.'
          : res === 'printed'
            ? 'PDF ساخته شد و پنجرهٔ چاپ باز شد.'
            : 'ساخت PDF ممکن نشد؛ متن آمادهٔ ارسال همچنان کار می‌کند.',
    );
  };

  const scopeSummaryClasses = summary.classes.filter((c) => c.recorded > 0);
  const scopedTotals =
    scopeKind === 'class'
      ? (() => {
          const rows = summary.classes.filter((c) => c.classId === scopeClassId);
          const t = rows.reduce(
            (a, r) => ({ present: a.present + r.present, absent: a.absent + r.absent, late: a.late + r.late, recorded: a.recorded + r.recorded }),
            { present: 0, absent: 0, late: 0, recorded: 0 },
          );
          return { ...t, presentPercent: t.recorded ? Math.round((t.present / t.recorded) * 1000) / 10 : 0 };
        })()
      : summary.totals;

  return (
    <Sheet visible={visible} onClose={onClose} title="تهیه گزارش حضور و غیاب">
      <T size={12.5} color={theme.muted} style={{ marginBottom: 10, lineHeight: 20 }}>
        دامنه و بازهٔ گزارش را انتخاب کنید؛ آمار از ثبت‌های همین دستگاه محاسبه و به‌صورت متن آمادهٔ ارسال می‌شود.
      </T>

      {/* دامنهٔ گزارش: همین پایه یا کل مدرسه */}
      <Row gap={8} style={{ marginBottom: 10 }}>
        {([['class', 'همین پایه'], ['school', 'کل مدرسه']] as ['class' | 'school', string][]).map(([k, label]) => {
          const active = scopeKind === k;
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={`گزارش ${label}`}
              accessibilityState={{ selected: active }}
              onPress={() => setScopeKind(k)}
              style={{ flex: 1, paddingVertical: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, alignItems: 'center', backgroundColor: active ? theme.primary : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}
            >
              <T size={12.5} weight={active ? '800' : '600'} color={active ? inkOn(theme.primary) : theme.subtext}>{label}</T>
            </Pressable>
          );
        })}
      </Row>

      {/* انتخاب پایه — فقط در حالت «همین پایه» */}
      {scopeKind === 'class' && (
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {data.classes.map((c) => {
            const active = c.id === scopeClassId;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={`پایهٔ ${c.name}`}
                accessibilityState={{ selected: active }}
                onPress={() => setScopeClassId(c.id)}
                style={{ paddingVertical: 11, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 11, backgroundColor: active ? theme.primarySoft : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}
              >
                <T size={12.5} weight={active ? '800' : '600'} color={active ? theme.primary : theme.subtext}>{c.name}</T>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* نام دانش‌آموزان در متن گزارش */}
      <Row gap={8} style={{ marginBottom: 12 }}>
        {([[true, 'با نام دانش‌آموزان'], [false, 'فقط آمار']] as [boolean, string][]).map(([v, label]) => {
          const active = withNames === v;
          return (
            <Pressable
              key={String(v)}
              accessibilityRole="button"
              accessibilityLabel={`گزارش ${label}`}
              accessibilityState={{ selected: active }}
              onPress={() => setWithNames(v)}
              style={{ flex: 1, paddingVertical: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, alignItems: 'center', backgroundColor: active ? theme.primary : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}
            >
              <T size={12} weight={active ? '800' : '600'} color={active ? inkOn(theme.primary) : theme.subtext}>{label}</T>
            </Pressable>
          );
        })}
      </Row>

      {/* بازهٔ گزارش */}
      <View style={{ flexDirection: 'row-reverse', gap: 8, marginBottom: 12 }}>
        {([['day', 'یک روز'], ['week', 'یک هفته'], ['month', 'ماهانه'], ['custom', 'بازهٔ دلخواه']] as [RangeMode, string][]).map(([m, label]) => {
          const active = mode === m;
          return (
            <Pressable
              key={m}
              accessibilityRole="button"
              accessibilityLabel={`گزارش ${label}`}
              accessibilityState={{ selected: active }}
              onPress={() => setMode(m)}
              style={{ flex: 1, paddingVertical: 12, minHeight: 44, justifyContent: 'center', borderRadius: 12, alignItems: 'center', backgroundColor: active ? theme.primary : theme.card, borderWidth: 1, borderColor: active ? theme.primary : theme.border }}
            >
              <T size={12} weight={active ? '800' : '600'} color={active ? inkOn(theme.primary) : theme.subtext}>{label}</T>
            </Pressable>
          );
        })}
      </View>

      <DateField
        label={mode === 'custom' ? 'از تاریخ' : mode === 'month' ? 'ماهی که گزارش می‌خواهید' : mode === 'week' ? 'یکی از روزهای آن هفته' : 'روز مورد نظر'}
        value={anchor}
        onChange={(k) => { setAnchor(k); if (mode === 'custom' && (!to || to < k)) setTo(k); }}
        title="انتخاب تاریخ گزارش"
      />
      {mode === 'custom' && <DateField label="تا تاریخ" value={to} onChange={setTo} title="انتخاب پایان بازه" />}

      <Card style={{ backgroundColor: theme.cardAlt, marginBottom: 12 }}>
        <T weight="800" size={13} face="body" style={{ marginBottom: 2 }}>
          {scopeKind === 'class' ? `پایهٔ ${activeClass?.name || '—'}` : 'کل مدرسه'}
        </T>
        <T size={11.5} color={theme.muted} style={{ marginBottom: 8 }}>{rangeLabel(range, mode)}</T>
        <T size={11.5} color={theme.muted} style={{ marginBottom: 8 }}>
          {toFa(summary.recordedDays)} روز از {toFa(summary.days)} روزِ این بازه ثبت شده است
        </T>
        <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
          {STATUS_ROWS.map((st) => (
            <View key={st.key} style={{ flex: 1, backgroundColor: theme.card, borderRadius: 10, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: theme.border }}>
              <T weight="800" size={16} color={st.color}>{toFa(scopedTotals[st.key])}</T>
              <T size={11.5} color={theme.muted}>{st.label}</T>
            </View>
          ))}
        </View>
        <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
          <T size={12} color={theme.subtext}>درصد حضور</T>
          <T size={12} weight="800" color={theme.primary}>{toFa(scopedTotals.presentPercent)}٪</T>
        </Row>
      </Card>

      {/* فهرست غایب‌ها و تأخیردارها — به تفکیک پایه */}
      {withNames && scopedNames.some((g) => g.absentTotal > 0 || g.lateTotal > 0) && (
        <Card style={{ marginBottom: 12 }}>
          <Row gap={6} style={{ alignItems: 'center', marginBottom: 8 }}>
            <Ionicons name="people-outline" size={16} color={theme.primary} />
            <T size={12.5} weight="800" color={theme.primary}>غایب‌ها و تأخیردارها</T>
          </Row>
          {scopedNames
            .filter((g) => g.absentTotal > 0 || g.lateTotal > 0)
            .map((g) => (
              <View key={g.classId} style={{ marginBottom: 10 }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                  <T weight="800" size={12.5}>{g.className}</T>
                  <T size={11.5} color={theme.muted}>
                    {toFa(g.absentTotal)} غایب · {toFa(g.lateTotal)} تأخیر
                  </T>
                </Row>
                <T size={11.5} color={theme.subtext} style={{ lineHeight: 19 }}>
                  ⛔️ غایب: {g.absent.length ? g.absent.map((e) => e.name).join('، ') : '—'}
                  {g.absentTotal > g.absent.length ? ` و ${toFa(g.absentTotal - g.absent.length)} نفر دیگر` : ''}
                </T>
                <T size={11.5} color={theme.subtext} style={{ lineHeight: 19 }}>
                  ⏰ تأخیر: {g.late.length ? g.late.map((e) => e.name).join('، ') : '—'}
                  {g.lateTotal > g.late.length ? ` و ${toFa(g.lateTotal - g.late.length)} نفر دیگر` : ''}
                </T>
              </View>
            ))}
        </Card>
      )}

      {/* ریز آمار پایه‌ها — فقط در گزارش مدرسه */}
      {scopeKind === 'school' && (
        scopeSummaryClasses.length === 0 ? (
          <Card style={{ marginBottom: 12, backgroundColor: theme.warning + '12', borderColor: theme.warning + '33' }}>
            <Row gap={8}>
              <Ionicons name="information-circle-outline" size={18} color={theme.warning} />
              <T size={12} color={theme.subtext} style={{ flex: 1, lineHeight: 20 }}>
                در این بازه هیچ حضوری ثبت نشده است. بازهٔ دیگری انتخاب کنید یا ابتدا حضور روز را ثبت کنید.
              </T>
            </Row>
          </Card>
        ) : (
          scopeSummaryClasses.map((c) => (
            <Row key={c.classId} style={{ justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.border }}>
              <View style={{ flex: 1 }}>
                <T weight="700" size={12.5}>{c.className}</T>
                <T size={11.5} color={theme.muted}>حاضر {toFa(c.present)} · غایب {toFa(c.absent)} · تأخیر {toFa(c.late)}</T>
              </View>
              <T size={12} weight="800" color={theme.primary}>{toFa(c.presentPercent)}٪</T>
            </Row>
          ))
        )
      )}

      {/* پیش‌نمایش کوتاه متن آمادهٔ ارسال */}
      <Card style={{ backgroundColor: theme.card, marginTop: 10, marginBottom: 12 }}>
        <Row gap={6} style={{ alignItems: 'center', marginBottom: 6 }}>
          <Ionicons name="document-text-outline" size={15} color={theme.primary} />
          <T size={12.5} weight="700" color={theme.primary}>متن آمادهٔ ارسال</T>
        </Row>
        <T size={11.5} color={theme.subtext} style={{ lineHeight: 19 }} numberOfLines={8}>{reportText}</T>
      </Card>

      {!!msg && <T size={12} color={theme.primary} style={{ textAlign: 'center', marginBottom: 8 }}>{msg}</T>}

      {/* خروجی چاپی: PDF واقعی در حافظهٔ دستگاه، سپس چاپ */}
      <Row gap={8} style={{ marginTop: 4 }}>
        <Button
          label="ذخیرهٔ PDF"
          loadingLabel="در حال ساخت…"
          icon="download-outline"
          variant="soft"
          onPress={() => makePdf('save')}
          style={{ flex: 1 }}
          loading={pdfBusy === 'save'}
          disabled={pdfBusy === 'print'}
        />
        <Button
          label="چاپ"
          loadingLabel="آماده‌سازی…"
          icon="print-outline"
          variant="soft"
          onPress={() => makePdf('print')}
          style={{ flex: 1 }}
          loading={pdfBusy === 'print'}
          disabled={pdfBusy === 'save'}
        />
      </Row>
      <Button label="ارسال متن گزارش" icon="share-social-outline" onPress={share} style={{ marginTop: 8 }} />
      <Button label="بستن" variant="soft" onPress={onClose} style={{ marginTop: 8 }} />
    </Sheet>
  );
}
