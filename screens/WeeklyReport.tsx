/**
 * مدیریار — «گزارش هفتگی مدرسه»
 *
 * یک صفحه از کل هفته: حضور، مالی، جلسات، بازدیدها، کارها و پیشِ رو — با سه
 * خروجی آمادهٔ فرستادن: متن (پیام‌رسان)، PDF (سربرگ مدرسه و امضای مدیر) و
 * تصویر تک‌صفحه‌ای (گروه‌ها و وضعیت).
 */
import React, { useMemo, useRef, useState } from 'react';
import { View, ScrollView, Pressable, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { Header } from '../components/Header';
import { T, Card, Row, useTheme, useLayout, SectionHeader, Button } from '../components/ui';
import { useStore } from '../lib/store';
import { toFa, todayKeyJ, shortDateLabel, shiftKey as addKey } from '../lib/persian';
import { buildWeeklyReport, weeklyPoster, weeklyReportText } from '../lib/weeklyReport';
import { exportWeeklyPdf, exportWeeklyPng, ExportMode } from '../lib/weeklyExport';
import { shareText } from '../lib/share';
import { useUndo } from '../components/kit/snackbar';

export function WeeklyReport({ onBack }: { onBack?: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { contentWidth } = useLayout();
  const { data } = useStore();
  const { show: flash } = useUndo();
  const [anchor, setAnchor] = useState(() => todayKeyJ());
  const [busy, setBusy] = useState(false);
  const posterRef = useRef<any>(null);

  const report = useMemo(() => buildWeeklyReport(data, anchor), [data, anchor]);
  const isCurrentWeek = anchor >= report.from && anchor <= report.to;
  const fileName = `modiryar-gozaresh-${report.from}`;

  const run = async (kind: 'text' | 'pdf' | 'png', mode: ExportMode = 'share') => {
    if (busy) return;
    setBusy(true);
    try {
      if (kind === 'text') {
        const r = await shareText('گزارش هفتگی مدرسه', weeklyReportText(report));
        flash(r === 'copied' ? 'متن گزارش کپی شد؛ در پیام‌رسان بچسبانید.' : r === 'failed' ? 'اشتراک‌گذاری متن ممکن نشد.' : 'متن گزارش آمادهٔ ارسال شد.');
      } else if (kind === 'pdf') {
        const r = await exportWeeklyPdf(report, mode);
        flash(
          r === 'shared' ? 'PDF گزارش به اشتراک گذاشته شد.'
            : r === 'printed' ? 'پنجرهٔ چاپ باز شد؛ «Save as PDF» را بزنید.'
              : r === 'saved' ? 'فایل PDF ذخیره شد.'
                : 'ساخت PDF ممکن نشد.',
        );
      } else {
        const r = await exportWeeklyPng(report, `${fileName}.png`, posterRef.current, mode);
        flash(
          r === 'shared' ? 'تصویر گزارش به اشتراک گذاشته شد.'
            : r === 'saved' ? 'تصویر گزارش ذخیره شد.'
              : 'ساخت تصویر ممکن نشد.',
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const kpi = (label: string, value: string, hint: string, icon: string, color: string) => (
    <Card style={{ flex: 1, minWidth: '45%', padding: 13, borderRadius: 18 }}>
      <Row gap={8} style={{ alignItems: 'center' }}>
        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: color + '1A', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon as any} size={17} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <T size={15} weight="800" color={color}>{value}</T>
          <T size={11.5} color={theme.muted} numberOfLines={1}>{label}</T>
        </View>
      </Row>
      <T size={11.5} color={theme.subtext} numberOfLines={1} style={{ marginTop: 6 }}>{hint}</T>
    </Card>
  );

  const bullet = (text: string, icon = 'ellipse') => (
    <Row key={text} gap={7} style={{ alignItems: 'flex-start', marginBottom: 6 }}>
      <Ionicons name={icon as any} size={7} color={theme.primary} style={{ marginTop: 7 }} />
      <T size={11.5} color={theme.subtext} style={{ flex: 1, lineHeight: 19 }}>{text}</T>
    </Row>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title="گزارش هفتگی" subtitle="یک صفحه از کل هفته — آمادهٔ ارسال به گروه مدرسه یا اداره" onBack={onBack} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}>
        {/* انتخاب هفته */}
        <Card style={{ marginTop: 14, padding: 12, borderRadius: 18 }}>
          <Row gap={8} style={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={() => setAnchor(addKey(report.from, -7))} accessibilityLabel="هفتهٔ قبل" hitSlop={10} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chevron-forward" size={20} color={theme.primary} />
            </Pressable>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <T size={12.5} weight="800">{report.label}</T>
              <T size={11.5} color={theme.muted} style={{ marginTop: 2 }}>
                {isCurrentWeek ? 'همین هفته' : `هفتهٔ ${shortDateLabel(report.from)}`}
              </T>
            </View>
            <Pressable
              onPress={() => setAnchor(addKey(report.from, 7))}
              disabled={isCurrentWeek}
              accessibilityLabel="هفتهٔ بعد"
              hitSlop={10}
              style={{ padding: 8, opacity: isCurrentWeek ? 0.3 : 1 }}
            >
              <Ionicons name="chevron-back" size={20} color={theme.primary} />
            </Pressable>
          </Row>
        </Card>

        {/* خروجی‌ها */}
        <Card style={{ marginTop: 12, padding: 12, borderRadius: 18 }}>
          <T size={11.5} weight="800" style={{ marginBottom: 9 }}>ارسال گزارش</T>
          <Row gap={8}>
            <Pressable onPress={() => void run('text')} disabled={busy} accessibilityLabel="ارسال متن گزارش" style={{ flex: 1 }}>
              <Card style={{ padding: 11, borderRadius: 14, alignItems: 'center' }}>
                <Ionicons name="chatbubble-ellipses-outline" size={19} color={theme.primary} />
                <T size={11.5} weight="700" style={{ marginTop: 5 }}>متن</T>
              </Card>
            </Pressable>
            <Pressable onPress={() => void run('pdf', Platform.OS === 'web' ? 'save' : 'share')} disabled={busy} accessibilityLabel="ارسال PDF گزارش" style={{ flex: 1 }}>
              <Card style={{ padding: 11, borderRadius: 14, alignItems: 'center' }}>
                <Ionicons name="document-text-outline" size={19} color={theme.danger} />
                <T size={11.5} weight="700" style={{ marginTop: 5 }}>PDF</T>
              </Card>
            </Pressable>
            <Pressable onPress={() => void run('png')} disabled={busy} accessibilityLabel="ارسال تصویر گزارش" style={{ flex: 1 }}>
              <Card style={{ padding: 11, borderRadius: 14, alignItems: 'center' }}>
                <Ionicons name="image-outline" size={19} color={theme.success} />
                <T size={11.5} weight="700" style={{ marginTop: 5 }}>تصویر</T>
              </Card>
            </Pressable>
          </Row>
          {busy && <T size={11.5} color={theme.muted} center style={{ marginTop: 8 }}>در حال ساخت خروجی…</T>}
        </Card>

        {/* اعداد کلیدی */}
        <SectionHeader icon="speedometer-outline" title="اعداد هفته" subtitle={`${toFa(report.daysRecorded)} از ${toFa(report.daysInWeek)} روز ثبت‌شده`} />
        <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 }}>
          {kpi('درصد حضور', `${toFa(report.attendance.presentPercent)}٪`, `${toFa(report.attendance.present)} حاضر از ${toFa(report.attendance.recorded)}`, 'checkmark-done-outline', theme.success)}
          {kpi('غیبت / تأخیر', `${toFa(report.attendance.absent)} / ${toFa(report.attendance.late)}`, 'در همین هفته', 'alert-circle-outline', theme.warning)}
          {kpi('گردش مالی', report.finance.count ? `${toFa(report.finance.count)} سند` : 'بدون سند', `دریافت ${toFa(report.finance.income)} · پرداخت ${toFa(report.finance.expense)}`, 'wallet-outline', theme.primary)}
          {kpi('جلسات و بازدید', `${toFa(report.meetings)} / ${toFa(report.classVisits)}`, 'جلسهٔ اولیا / بازدید کلاس', 'people-outline', theme.accent)}
        </View>

        {/* نکته‌های هفته */}
        <SectionHeader icon="sparkles-outline" title="نکته‌های هفته" subtitle="خلاصهٔ خودکار از دادهٔ همین هفته" />
        <Card style={{ padding: 13, borderRadius: 18 }}>
          {report.highlights.map((h) => bullet(h, 'ellipse'))}
        </Card>

        {/* بیشترین غیبت */}
        {report.topAbsent.length > 0 && (
          <>
            <SectionHeader icon="alert-circle-outline" title="بیشترین غیبت" subtitle="برای پیگیری با خانواده‌ها" />
            <Card style={{ padding: 13, borderRadius: 18 }}>
              {report.topAbsent.map((s) => (
                <Row key={`${s.name}-${s.className}`} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                  <Row gap={8} style={{ alignItems: 'center', flex: 1 }}>
                    <Ionicons name="person-outline" size={15} color={theme.muted} />
                    <T size={11.5} style={{ flex: 1 }} numberOfLines={1}>{s.name}{s.className ? ` — ${s.className}` : ''}</T>
                  </Row>
                  <T size={11.5} weight="800" color={theme.warning}>{toFa(s.count)} روز</T>
                </Row>
              ))}
            </Card>
          </>
        )}

        {/* هفتهٔ آینده */}
        {(report.examsNext.length > 0 || report.eventsNext.length > 0) && (
          <>
            <SectionHeader icon="calendar-outline" title="پیشِ رو" subtitle="امتحان‌ها و رویدادهای هفتهٔ آینده" />
            <Card style={{ padding: 13, borderRadius: 18 }}>
              {report.examsNext.map((e) => bullet(`امتحان ${e.title}${e.className ? ` — ${e.className}` : ''} (${e.when})`, 'document-text-outline'))}
              {report.eventsNext.map((e) => bullet(`${e.title} — ${e.when}`, 'calendar-outline'))}
            </Card>
          </>
        )}

        {/* پیشنهاد هفتهٔ بعد */}
        <SectionHeader icon="flag-outline" title="پیشنهاد برای هفتهٔ بعد" subtitle="سه کار کوچک که بیشترین اثر را دارند" />
        <Card style={{ padding: 13, borderRadius: 18 }}>
          {report.nextSteps.length ? report.nextSteps.map((s) => bullet(s, 'arrow-back-circle-outline')) : bullet('همه‌چیز مرتب است؛ همین روند را ادامه بده.', 'checkmark-circle-outline')}
        </Card>

        <Button label="ارسال متن گزارش" icon="chatbubble-ellipses-outline" onPress={() => void run('text')} style={{ marginTop: 16 }} />

        {/* پوستر پنهان برای گرفتن PNG در نسخهٔ بومی */}
        {Platform.OS !== 'web' ? (
          <View style={{ position: 'absolute', left: 0, top: 0, opacity: 1, transform: [{ translateX: -4000 }] }} pointerEvents="none">
            <WeeklyPosterView ref={posterRef} report={report} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

/** نمای پوستر تک‌صفحه‌ای — فقط برای عکس‌برداری در نسخهٔ بومی */
const WeeklyPosterView = React.forwardRef<any, { report: ReturnType<typeof buildWeeklyReport> }>(({ report }, ref) => {
  const P = weeklyPoster(report);
  return (
    <View ref={ref} collapsable={false} style={{ width: 1080, backgroundColor: '#fff', padding: 48 }}>
      <View style={{ backgroundColor: '#2F565A', borderRadius: 22, padding: 26, marginBottom: 20 }}>
        <T size={22} weight="800" color="#fff">{P.title}</T>
        <T size={13} color="rgba(255,255,255,0.9)" style={{ marginTop: 6 }}>{P.subtitle}</T>
        <T size={13} weight="800" color="#fff" style={{ marginTop: 8 }}>{P.school}{P.manager ? ` — مدیر: ${P.manager}` : ''}</T>
      </View>
      <View style={{ flexDirection: 'row-reverse', gap: 12, marginBottom: 18 }}>
        {P.kpis.map((k) => (
          <View key={k.label} style={{ flex: 1, borderWidth: 1, borderColor: '#E0EEEF', borderRadius: 16, padding: 14, alignItems: 'center' }}>
            <T size={20} weight="800" color="#2F565A">{k.value}</T>
            <T size={11.5} color="#6B7280" style={{ marginTop: 4 }}>{k.label}</T>
          </View>
        ))}
      </View>
      {P.sections.map((s) => (
        <View key={s.title} style={{ marginBottom: 16 }}>
          <T size={14} weight="800" color="#2F565A" style={{ marginBottom: 6 }}>{s.title}</T>
          {s.lines.map((l) => (
            <T key={l} size={11.5} color="#143538" style={{ lineHeight: 24 }}>• {l}</T>
          ))}
        </View>
      ))}
      <T size={11.5} color="#6F8A8C" style={{ marginTop: 8 }}>{P.footer}</T>
    </View>
  );
});
