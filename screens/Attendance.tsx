import React, { useMemo, useState, useRef, useEffect } from 'react';
import { View, ScrollView, Pressable, Platform, Linking, FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '../lib/icons';
import { GlassSurface } from '../components/kit/glass';
import { inkOn } from '../lib/theme';
import { useTourTarget } from '../components/tour/registry';
import { Header } from '../components/Header';
import { T, Card, Row, Button, Sheet, useTheme, useLayout, SelectRow } from '../components/ui';
import { RosterEmpty, RosterEntry, type RosterRequest } from '../components/RosterEntry';
import { useToast } from '../components/kit/snackbar';
import { useNav } from '../lib/nav';
import { absenteesOn } from '../lib/domain/followup';
import { useStore, AttendStatus, Student } from '../lib/store';
import { todayJalali, formatJalali, jalaliKey, toGregorian, toJalali, toFa } from '../lib/persian';
import { startVoice, isVoiceSupported, VoiceHandle, findCandidates, PART_LABEL, MatchPart, voiceErrorFa, modeHintFa } from '../lib/voice';
import { classDay, setStatus as setStatusPure, markAll as markAllPure, countStatuses } from '../lib/domain/attendance';
import { AttendanceReportSheet } from '../components/AttendanceReportSheet';

const STATUSES: { key: AttendStatus; label: string; icon: string; color: string }[] = [
  { key: 'present', label: 'حاضر', icon: 'checkmark', color: '#16A34A' },
  { key: 'absent', label: 'غایب', icon: 'close', color: '#DC2626' },
  { key: 'late', label: 'تأخیر', icon: 'time', color: '#E5A50A' },
];

export function Attendance({ embedded = false }: { embedded?: boolean } = {}) {
  // اهداف راهنمای تصویری (نورافکن روی همان عناصر واقعی)
  const tClass = useTourTarget('att-class');
  const tVoice = useTourTarget('att-voice');
  const tCounts = useTourTarget('att-counts');
  const tQuick = useTourTarget('att-quick');
  const tReport = useTourTarget('att-report');
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { data, update, logEvent } = useStore();
  const toast = useToast();
  const nav = useNav();
  const { contentWidth } = useLayout();
  const [classId, setClassId] = useState(data.classes[0]?.id ?? '');
  const [entry, setEntry] = useState<RosterRequest | null>(null);
  const [offset, setOffset] = useState(0); // days from today

  const { key, label } = useMemo(() => {
    const [ty, tm, td] = todayJalali();
    const [gy, gm, gd] = toGregorian(ty, tm, td);
    const d = new Date(gy, gm - 1, gd + offset);
    const [jy2, jm2, jd2] = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return { key: jalaliKey(jy2, jm2, jd2), label: formatJalali(jy2, jm2, jd2) };
  }, [offset]);

  const cls = data.classes.find((c) => c.id === classId);
  const dayData = classDay(data.attendance, key, classId);

  const setStatus = (studentId: string, status: AttendStatus) => {
    update((d) => ({ ...d, attendance: setStatusPure(d.attendance, key, classId, studentId, status, true) }));
  };

  const setStatusForce = (studentId: string, status: AttendStatus) => {
    update((d) => ({ ...d, attendance: setStatusPure(d.attendance, key, classId, studentId, status) }));
  };

  const markAll = (status: AttendStatus) => {
    if (!cls?.students.length) return;
    const studentIds = cls.students.map((s) => s.id);
    update((d) => ({ ...d, attendance: markAllPure(d.attendance, key, classId, studentIds, status) }));
    logEvent('attendance.save', `${cls.name} · ${key}`);
    // بازخورد واضح با تیک: «غیبت ثبت شد» / «حضور ثبت شد»
    const word = status === 'absent' ? 'غیبت' : status === 'late' ? 'تأخیر' : status === 'present' ? 'حضور' : 'وضعیت';
    toast(`${word} کل ${cls.name} ثبت شد`);
  };

  const counts = useMemo(() => countStatuses(dayData), [dayData]);
  /** غایبان امروزِ همین کلاس که هنوز پیگیری نشده‌اند — حلقهٔ «ثبت ← اطلاع به ولی» */
  const pendingFollowUps = useMemo(
    () => absenteesOn(data, key).filter((r) => r.classId === classId && !r.status).length,
    [data, key, classId],
  );

  // ---------- Voice ----------
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const session = useRef(0);
  const [transcript, setTranscript] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<AttendStatus>('absent');
  const [matches, setMatches] = useState<{ id: string; name: string; classId: string; className: string; score: number; part: MatchPart }[]>([]);
  const [voiceLog, setVoiceLog] = useState<string[]>([]);
  const [voiceError, setVoiceError] = useState<string>('');
  /** حالت تشخیص گفتار: روی دستگاه (آفلاین) یا با سرویس آنلاین — ۱٫۳٫۱۱ */
  const [voiceMode, setVoiceMode] = useState<'on-device' | 'network' | ''>('');
  const handleRef = useRef<VoiceHandle | null>(null);
  const supported = isVoiceSupported();

  useEffect(() => () => { ++session.current; handleRef.current?.stop(); }, []);

  // همهٔ دانش‌آموزان مدرسه به‌همراه کلاسشان — تا اگر نام کامل گفته نشد، کاندیدها نمایش داده شوند
  const allStudents = useMemo(
    () => data.classes.flatMap((c) => c.students.map((st) => ({ id: st.id, name: st.name, classId: c.id, className: c.name }))),
    [data.classes],
  );

  const computeMatches = (text: string) => {
    const found = findCandidates(text, allStudents, 55, 6).map((m) => ({
      id: m.item.id,
      name: m.item.name,
      classId: m.item.classId,
      className: m.item.className,
      score: m.score,
      part: m.part,
    }));
    setMatches(found);
  };

  const beginListen = () => {
    const id = ++session.current;
    let heard = false, failed = false;
    setTranscript(''); setMatches([]); setVoiceError(''); setVoiceMode(''); setStarting(true);
    const h = startVoice(
      text => { if (id !== session.current) return; heard = true; setTranscript(text); computeMatches(text); },
      () => {
        if (id !== session.current) return;
        setStarting(false); setListening(false); handleRef.current = null;
        if (!heard && !failed) setVoiceError(voiceErrorFa('no-speech'));
      },
      code => { if (id !== session.current) return; failed = true; setStarting(false); setListening(false); setVoiceError(voiceErrorFa(code)); },
      { hints: allStudents.map(s => s.name),
        onStarted: () => { if (id === session.current) { setStarting(false); setListening(true); } },
        onMode: mode => { if (id === session.current) setVoiceMode(mode); } },
    );
    handleRef.current = h;
    if (!h) { setStarting(false); if (!failed) setVoiceError(voiceErrorFa('start-failed')); }
  };
  const stopListen = () => { ++session.current; handleRef.current?.stop(); handleRef.current = null; setStarting(false); setListening(false); setVoiceMode(''); };

  const applyPick = (m: { id: string; name: string; classId: string; className: string }, status: AttendStatus) => {
    update((d) => {
      const att = { ...d.attendance };
      const day = { ...(att[key] || {}) };
      const clsRec = { ...(day[m.classId] || {}) };
      clsRec[m.id] = status;
      day[m.classId] = clsRec;
      att[key] = day;
      return { ...d, attendance: att };
    });
    const lbl = STATUSES.find((s) => s.key === status)!.label;
    const sameClass = m.classId === classId;
    setVoiceLog((l) => [`${m.name}${sameClass ? '' : ` (${m.className})`} ← ${lbl}`, ...l].slice(0, 8));
    setTranscript(''); setMatches([]); setVoiceError('');
  };

  const openVoice = () => { setVoiceOpen(true); setVoiceLog([]); setTranscript(''); setMatches([]); setVoiceError(''); };

  // ---------- تهیهٔ گزارش حضور و غیاب ----------
  // شیت مشترک با صفحهٔ تقویم؛ این‌جا پیش‌فرض «همین پایه» است.
  const [reportOpen, setReportOpen] = useState(false);
  const openReport = () => setReportOpen(true);

  const closeVoice = () => { stopListen(); setVoiceOpen(false); };

  return (
    <View style={{ flex: 1 }}>
      {!embedded && <Header title="حضور و غیاب" subtitle="ثبت روزانه حضور دانش‌آموزان" right={<Pressable accessibilityRole="button" accessibilityLabel="گشودن ثبت صوتی" onPress={openVoice} hitSlop={10} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="mic" size={22} color="#fff" /></Pressable>} />}
      {/* فهرست دانش‌آموزان با FlatList — نسخهٔ ۱٫۰٫۱۰:
          قبلاً همهٔ ردیف‌ها یک‌جا رندر می‌شدند و در کلاس‌های پرجمعیت کند می‌شد */}
      <FlatList
        data={cls?.students || []}
        keyExtractor={(st) => st.id}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 122, alignSelf: 'center', width: '100%', maxWidth: contentWidth }}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          <>
            <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="روز قبل" onPress={() => setOffset((o) => o - 1)} style={{ padding: 8, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-forward" size={22} color={theme.primary} /></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="رفتن به امروز" onPress={() => setOffset(0)} style={{ minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center' }}><T weight="700" color={offset === 0 ? theme.primary : theme.text}>{offset === 0 ? 'امروز' : label}</T></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="روز بعد" onPress={() => setOffset((o) => o + 1)} style={{ padding: 8, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={22} color={theme.primary} /></Pressable>
            </Row>

            <View ref={tClass} collapsable={false}>
              <SelectRow options={data.classes.map((c) => ({ label: c.name, value: c.id }))} value={classId} onChange={setClassId} />
            </View>

            {!cls?.students.length && <RosterEmpty classes={data.classes} classId={classId} onStart={setEntry} onSelect={setClassId} />}

            <Pressable ref={tVoice} collapsable={false} accessibilityRole="button" accessibilityLabel="ثبت غیبت با صدا" onPress={openVoice} style={{ marginBottom: 12 }}>
              <Row gap={10} style={{ backgroundColor: theme.primarySoft, borderRadius: 14, padding: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="mic" size={22} color="#fff" /></View>
                <View style={{ flex: 1 }}><T weight="700" color={theme.primary}>ثبت غیبت با صدا</T><T size={12} color={theme.subtext}>نام دانش‌آموز را بگویید تا بدون جستجو ثبت شود</T></View>
                <Ionicons name="chevron-back" size={20} color={theme.primary} />
              </Row>
            </Pressable>

            <View ref={tCounts} collapsable={false} style={{ flexDirection: 'row-reverse', gap: 8, marginBottom: 12 }}>
              {STATUSES.map((s) => (
                <GlassSurface key={s.key} theme={theme} radius={14} style={{ flex: 1, paddingVertical: 9, alignItems: 'center' }}>
                  <T weight="800" size={21}>{toFa(counts[s.key])}</T>
                  <Row gap={5}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: s.color }} /><T size={12} color={theme.subtext}>{s.label}</T></Row>
                </GlassSurface>
              ))}
            </View>

            {!!cls?.students.length && <View ref={tQuick} collapsable={false}>
            <Row style={{ marginBottom: 12 }} gap={8}>
              <Pressable accessibilityRole="button" accessibilityLabel="همه حاضر" onPress={() => markAll('present')} style={{ flex: 1, backgroundColor: theme.primarySoft, paddingVertical: 12, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><T weight="700" color={theme.primary} size={13}>همه حاضر</T></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="همه غایب" onPress={() => markAll('absent')} style={{ flex: 1, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><T weight="700" color={theme.subtext} size={13}>همه غایب</T></Pressable>
            </Row>
            </View>}

            {pendingFollowUps > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="پیگیری غیبت‌های امروز"
                onPress={() => nav?.navigate('FollowUp')}
                style={{ marginBottom: 12, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.warning, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}
              >
                <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="alert-circle-outline" size={18} color={theme.warning} />
                </View>
                <View style={{ flex: 1 }}>
                  <T weight="800" size={13.5}>{toFa(pendingFollowUps)} غایب بدون پیگیری</T>
                  <T size={11.5} color={theme.muted}>پیام آماده به ولی، تماس و ثبت نتیجه — یک لمس</T>
                </View>
                <Ionicons name="chevron-back" size={18} color={theme.muted} />
              </Pressable>
            ) : null}

            {/* تهیه گزارش: روز، هفته، ماه یا بازهٔ دلخواه */}
            <Pressable
              ref={tReport}
              collapsable={false}
              accessibilityRole="button"
              accessibilityLabel="تهیه گزارش حضور و غیاب"
              onPress={openReport}
              style={{ marginBottom: 12, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}
            >
              <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="share-social-outline" size={18} color={theme.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T weight="700" size={13.5}>تهیه گزارش</T>
                <T size={11.5} color={theme.muted}>آمار غیبت‌ها برای اشتراک‌گذاری در پیام‌رسان‌ها</T>
              </View>
              <Ionicons name="chevron-back" size={18} color={theme.primary} />
            </Pressable>
          </>
        }
        renderItem={({ item: st, index: i }) => {
          const cur = dayData[st.id];
          return (
            <Card style={{ marginBottom: 10, paddingVertical: 12 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={10} style={{ flex: 1 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}><T size={13} weight="700" color={theme.subtext}>{toFa(i + 1)}</T></View>
                  <T weight="600" style={{ flex: 1 }}>{st.name}</T>
                </Row>
                <Row gap={6}>
                  {STATUSES.map((s) => {
                    const active = cur === s.key;
                    return (
                      <Pressable
                        key={s.key}
                        accessibilityRole="button"
                        accessibilityLabel={`${s.label} — ${st.name}`}
                        accessibilityState={{ selected: active }}
                        onPress={() => setStatus(st.id, s.key)}
                        style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: active ? s.color : theme.cardAlt, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Ionicons name={s.icon as any} size={19} color={active ? inkOn(s.color) : theme.muted} />
                      </Pressable>
                    );
                  })}
                </Row>
              </Row>
            </Card>
          );
        }}
      />

      {entry && <RosterEntry request={entry} onSelectClass={setClassId} onClose={() => setEntry(null)} />}

      <AttendanceReportSheet
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        classId={classId}
        defaultScope="class"
      />

      <Sheet visible={voiceOpen} onClose={closeVoice} title="ثبت حضور با صدا">
        <T size={13} color={theme.muted} style={{ marginBottom: 10 }}>وضعیت مورد نظر را انتخاب و سپس نام دانش‌آموز را به فارسی بگویید.</T>
        {Platform.OS !== 'web' && (
          <Row gap={6} style={{ alignItems: 'center', marginBottom: 10 }}>
            <Ionicons name="shield-checkmark-outline" size={13} color={theme.muted} />
            <T size={11.5} color={theme.muted} style={{ flex: 1, lineHeight: 17 }}>
              گفتار برای تبدیل به متن به سرویس تشخیص گفتار دستگاه (گوگل/اپل) فرستاده می‌شود؛ مدیریار صدای شما را ذخیره نمی‌کند.
            </T>
          </Row>
        )}
        <SelectRow options={STATUSES.map((s) => ({ label: s.label, value: s.key }))} value={voiceStatus} onChange={(v) => setVoiceStatus(v as AttendStatus)} />

        {!supported ? (
          <Card style={{ marginBottom: 12 }}>
            <Row gap={8}><Ionicons name="information-circle-outline" size={20} color={theme.warning} /><T size={13} color={theme.subtext} style={{ flex: 1 }}>تشخیص گفتار در این دستگاه/مرورگر پشتیبانی نمی‌شود. در نسخهٔ نصبی، اپ را با آخرین بیلد نصب کنید (ماژول تشخیص گفتار سیستم). در ادامه می‌توانید نام را تایپ کنید.</T></Row>
          </Card>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={starting || listening ? 'توقف شنیدن' : 'شروع شنیدن نام'} onPress={starting || listening ? stopListen : beginListen} style={{ alignItems: 'center', marginBottom: 14 }}>
            <View style={{ width: 92, height: 92, borderRadius: 46, backgroundColor: listening ? theme.danger : theme.primary, alignItems: 'center', justifyContent: 'center', shadowColor: listening ? theme.danger : theme.primary, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
              <Ionicons name={listening ? 'stop' : 'mic'} size={40} color="#fff" />
            </View>
            <T weight="700" color={listening ? theme.danger : theme.primary} style={{ marginTop: 10 }}>{starting ? 'در انتظار شروع میکروفن · لغو' : listening ? 'در حال شنیدن (برای توقف بزنید)' : 'برای صحبت لمس کنید'}</T>
            {!!voiceMode && (
              <T size={11} color={theme.muted} style={{ marginTop: 4 }}>{modeHintFa(voiceMode)}</T>
            )}
          </Pressable>
        )}

        {/* جستجوی دستی — همیشه در دسترس */}
        <ManualSearch students={allStudents} onPick={(m) => applyPick(m, voiceStatus)} theme={theme} />

        {!!voiceError && (
          <Card style={{ marginBottom: 12, backgroundColor: theme.danger + '12', borderColor: theme.danger + '30' }}>
            <Row gap={8}>
              <Ionicons name="warning-outline" size={18} color={theme.danger} />
              <T size={12} color={theme.danger} style={{ flex: 1, lineHeight: 20 }}>{voiceError}</T>
            </Row>
          </Card>
        )}

        {!!transcript && (
          <Card style={{ marginBottom: 12, backgroundColor: theme.cardAlt }}>
            <Row gap={8}><Ionicons name="chatbox-ellipses-outline" size={18} color={theme.muted} /><T style={{ flex: 1 }}>{transcript}</T></Row>
          </Card>
        )}

        {matches.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <Row gap={6} style={{ alignItems: 'center', marginBottom: 8 }}>
              <Ionicons name="people-outline" size={15} color={theme.subtext} />
              <T size={13} weight="700" color={theme.subtext}>کاندیدهای مشابه — برای چه کسی و با چه وضعیتی ثبت شود؟</T>
            </Row>
            {matches.map((m) => {
              const sameClass = m.classId === classId;
              return (
                <Card key={m.id} style={{ marginBottom: 9, paddingVertical: 11 }}>
                  <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Row gap={9} style={{ flex: 1 }}>
                      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="person" size={17} color={theme.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <T weight="700" numberOfLines={1}>{m.name}</T>
                        <Row gap={5} style={{ alignItems: 'center', marginTop: 2 }}>
                          <T size={11.5} color={theme.muted}>{sameClass ? m.className : `${m.className}`} · {PART_LABEL[m.part]}</T>
                          <View style={{ backgroundColor: m.part === 'full' ? theme.success + '18' : theme.warning + '18', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 }}>
                            <T size={11.5} weight="700" color={m.part === 'full' ? theme.success : theme.warning}>{toFa(String(m.score))}٪</T>
                          </View>
                        </Row>
                      </View>
                    </Row>
                    <Row gap={5}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`حاضر — ${m.name}`} onPress={() => applyPick(m, 'present')} style={{ backgroundColor: theme.success + '18', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 }}>
                        <T size={11.5} weight="800" color={theme.success}>حاضر</T>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`غایب — ${m.name}`} onPress={() => applyPick(m, 'absent')} style={{ backgroundColor: theme.danger + '16', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 }}>
                        <T size={11.5} weight="800" color={theme.danger}>غایب</T>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`تأخیر — ${m.name}`} onPress={() => applyPick(m, 'late')} style={{ backgroundColor: theme.warning + '18', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 }}>
                        <T size={11.5} weight="800" color={theme.warning}>تأخیر</T>
                      </Pressable>
                    </Row>
                  </Row>
                </Card>
              );
            })}
          </View>
        )}

        {voiceLog.length > 0 && (
          <View style={{ marginTop: 6 }}>
            <T size={13} weight="700" color={theme.subtext} style={{ marginBottom: 6 }}>ثبت‌شده‌ها:</T>
            {voiceLog.map((l, i) => (
              <Row key={i} gap={8} style={{ marginBottom: 4 }}><Ionicons name="checkmark-circle" size={16} color={theme.success} /><T size={13} color={theme.subtext}>{l}</T></Row>
            ))}
          </View>
        )}
        <Button label="پایان" icon="checkmark-done-outline" variant="soft" onPress={closeVoice} style={{ marginTop: 10 }} />
      </Sheet>
    </View>
  );
}

function ManualSearch({ students, onPick, theme }: { students: { id: string; name: string; classId: string; className: string }[]; onPick: (st: { id: string; name: string; classId: string; className: string }) => void; theme: any }) {
  const [q, setQ] = useState('');
  const res = students.filter((s) => s.name.includes(q) || q === '').slice(0, 6);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ backgroundColor: theme.cardAlt, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <View style={{ flex: 1 }}>
          <TextInputFa value={q} onChangeText={setQ} theme={theme} placeholder="جستجوی نام دانش‌آموز" />
        </View>
      </View>
      {q.length > 0 && res.length === 0 && (
        <Card style={{ marginTop: 8 }}>
          <T size={13} color={theme.subtext} style={{ marginBottom: 8 }}>با این نام دانش‌آموزی پیدا نشد.</T>
          <Button label="پاک کردن فیلتر" variant="soft" onPress={() => setQ('')} />
        </Card>
      )}
      {q.length > 0 && res.map((s) => (
        <Pressable key={s.id} onPress={() => { onPick(s); setQ(''); }}>
          <Card style={{ marginTop: 8 }}><Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T weight="600">{s.name}</T><T size={11.5} color={theme.muted}>{s.className}</T></View><View style={{ backgroundColor: theme.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 }}><T size={12} weight="700" color="#fff">ثبت</T></View></Row></Card>
        </Pressable>
      ))}
    </View>
  );
}

function TextInputFa({ value, onChangeText, placeholder, theme }: { value: string; onChangeText: (t: string) => void; placeholder: string; theme: any }) {
  const { TextInput } = require('react-native');
  return <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={theme.muted} style={{ fontFamily: 'BTitr', paddingVertical: 11, color: theme.text, textAlign: 'right', fontSize: 15 }} />;
}
