import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Ionicons } from '../lib/icons';
import { T, Card, Row, useTheme } from './ui';
import { IconGlyph } from './IconGlyph';
import { CountUp, PressableScale, ProgressBar, ProgressRing } from './motion';
import { toFa } from '../lib/persian';
import type { Checklist, ChecklistDays } from '../lib/store';
import { checklistDayReport } from '../lib/domain/checklist';

export function TodayProgress({ checklists, days, dateKey, onOpen }: {
  checklists: Checklist[];
  /** وضعیت روزبه‌روز چک‌لیست‌ها (تیک دیروز در امروز شمرده نمی‌شود) */
  days?: ChecklistDays;
  dateKey: string;
  onOpen: (id: string) => void;
}) {
  const theme = useTheme();

  const report = useMemo(() => checklistDayReport(days, checklists, dateKey), [days, checklists, dateKey]);
  const { done, total, pct } = report;

  const pctFa = Math.round(pct * 100);

  return (
    <Card style={{ marginTop: 18, padding: 18, borderRadius: 24 }}>
      <Row gap={16} style={{ alignItems: 'center' }}>
        <ProgressRing size={96} stroke={11} progress={pct} color={theme.primary} track={theme.primarySoft}>
          <View style={{ alignItems: 'center' }}>
            <CountUp value={pctFa} size={23} weight="800" color={theme.primary} suffix="٪" />
            <T size={11.5} color={theme.muted} style={{ marginTop: -2 }}>امروز</T>
          </View>
        </ProgressRing>

        <View style={{ flex: 1 }}>
          <T size={16} weight="800">اجرای کارهای امروز</T>
          <T size={12} color={theme.muted} style={{ marginTop: 3 }}>
            {total === 0 ? 'چک‌لیستی ثبت نشده' : done === 0 ? `${toFa(total)} مورد در انتظار — از اولین تیک شروع کن` : `${toFa(done)} از ${toFa(total)} مورد انجام شده`}
          </T>

          <View style={{ marginTop: 12, gap: 9 }}>
            {report.per.slice(0, 4).map((st) => {
              const c = checklists.find((x) => x.id === st.id)!;
              const d = st.done;
              const p = st.pct;
              return (
                <PressableScale key={c.id} onPress={() => onOpen(c.id)} haptic="light" scaleTo={0.98}>
                  <Row gap={8} style={{ alignItems: 'center' }}>
                    {/* آیکون بزرگ‌تر و کادر کمی بزرگ‌تر تا آیکون‌های خطی در این نوار خوانا باشند */}
                    <View testID={`chk-icon-${c.id}`} style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                      <IconGlyph name={c.icon} size={20} color={theme.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                        <T size={11.5} color={theme.subtext} numberOfLines={1}>{c.name}</T>
                        <T size={11.5} weight="700" color={p === 1 ? theme.success : theme.muted}>{toFa(d)}/{toFa(c.items.length)}</T>
                      </Row>
                      <ProgressBar progress={p} color={p === 1 ? theme.success : theme.primary} track={theme.primarySoft} height={5} />
                    </View>
                  </Row>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </Row>
    </Card>
  );
}
