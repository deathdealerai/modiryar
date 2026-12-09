import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useColorScheme } from 'react-native';
import { loadJSON, saveJSON } from './storage';
import { Theme, lightTheme, darkTheme, femaleLightTheme, femaleDarkTheme } from './theme';

// ---------- Types ----------
export type StudentRecordType = 'absence' | 'late' | 'visit' | 'counselor_school' | 'counselor_district';
export type StudentRecord = { id: string; type: StudentRecordType; date: string; note?: string };
export type Student = { id: string; name: string; parentPhone?: string; nationalId?: string; isRep?: boolean; records?: StudentRecord[] };
export type SchoolClass = { id: string; name: string; grade?: string; students: Student[] };
export type PersonnelRole =
  | 'deputy_edu'       // معاون آموزشی
  | 'deputy_culture'   // معاون پرورشی
  | 'deputy_admin'     // معاون اجرایی
  | 'counselor'        // مشاور
  | 'health'           // مربی بهداشت
  | 'teacher'          // دبیر
  | 'servant';         // خدمتگزار

export type Teacher = { id: string; name: string; subject: string; phone: string; role?: PersonnelRole };

export const PERSONNEL_ROLES: { key: PersonnelRole; label: string; icon: string }[] = [
  { key: 'deputy_edu', label: 'معاون آموزشی', icon: 'medal-outline' },
  { key: 'deputy_culture', label: 'معاون پرورشی', icon: 'heart-outline' },
  { key: 'deputy_admin', label: 'معاون اجرایی', icon: 'briefcase-outline' },
  { key: 'counselor', label: 'مشاور', icon: 'chatbubbles-outline' },
  { key: 'health', label: 'مربی بهداشت', icon: 'medkit-outline' },
  { key: 'teacher', label: 'دبیر', icon: 'school-outline' },
  { key: 'servant', label: 'خدمتگزار', icon: 'construct-outline' },
];

export const roleMeta = (r?: PersonnelRole) =>
  PERSONNEL_ROLES.find((x) => x.key === r) || PERSONNEL_ROLES.find((x) => x.key === 'teacher')!;
export type AttendStatus = 'present' | 'absent' | 'late' | 'excused';
export type AttendanceDay = Record<string, Record<string, AttendStatus>>; // classId -> studentId -> status, per dateKey

export type ScheduleItem = { id: string; day: number; period: number; subject: string; className: string; room: string; teacher?: string; year: string };
export type Exam = { id: string; subject: string; className: string; date: string; time: string; type: string; done: boolean };
export type ParentMeeting = { id: string; parent: string; student: string; className?: string; scope: 'student' | 'class'; date: string; time: string; topic: string; done: boolean };
export type Visit = { id: string; name: string; reason: string; date: string; status: 'pending' | 'done' };
export type MinuteItem = { id: string; text: string };
export type Council = { id: string; name: string; icon: string; members: string; sessions: CouncilSession[] };
export type CouncilSession = { id: string; date: string; title: string; agenda: string; attendees: string; absentees: string; decisions: MinuteItem[] };
export type CalEvent = { id: string; dateKey: string; title: string; type: 'event' | 'holiday' | 'alarm'; time?: string };
export type LinkItem = { id: string; title: string; url: string; icon: string };
export type SmsTemplate = { id: string; title: string; body: string };
export type DocSection = { id: string; title: string; body: string };
export type DocItem = { id: string; title: string; category: string; updated: string; summary: string; url: string; sections: DocSection[] };
export type CheckStatus = 'none' | 'done' | 'fail';
export type CheckItem = { id: string; text: string; status: CheckStatus };
export type Checklist = { id: string; name: string; icon: string; items: CheckItem[] };

// ---------- امور مالی ----------
export type Contribution = { id: string; studentId: string; classId: string; amount: number; dateKey: string; note?: string };
export type FinanceKind = 'expense' | 'income';
export type FinanceEntry = {
  id: string;
  kind: FinanceKind;
  title: string;
  amount: number;
  dateKey: string;      // کلید شمسی YYYY-MM-DD
  invoiceNo?: string;   // شمارهٔ فاکتور
  photo?: string;       // data-URI فشردهٔ تصویر فاکتور
  note?: string;
};

export type DataShape = {
  classes: SchoolClass[];
  teachers: Teacher[];
  attendance: Record<string, AttendanceDay>; // dateKey -> {classId -> {studentId -> status}}
  schedule: ScheduleItem[];
  academicYears: string[];
  academicYear: string;
  exams: Exam[];
  meetings: ParentMeeting[];
  visits: Visit[];
  councils: Council[];
  events: CalEvent[];
  links: LinkItem[];
  sms: SmsTemplate[];
  documents: DocItem[];
  checklists: Checklist[];
  contributions: Contribution[];
  finance: FinanceEntry[];
  profile: { school: string; manager: string; level?: string; gender?: 'male' | 'female'; avatarId?: string; degreeLevel?: string; degreeField?: string; degreeOrientation?: string; officialYears?: string; managementYears?: string; phone?: string; personnelCode?: string; dorah?: string; schoolCode?: string; schoolPhone?: string; spaceCode?: string; nationalId?: string; bankAccount?: string; address?: string; postalCode?: string; electricBill?: string; waterBill?: string; gasBill?: string; phoneBill?: string };
};

const uid = () => Math.random().toString(36).slice(2, 10);

export const RECORD_META: Record<StudentRecordType, { label: string; icon: string }> = {
  absence: { label: 'غیبت', icon: 'close-circle-outline' },
  late: { label: 'تأخیر', icon: 'time-outline' },
  visit: { label: 'مراجعه اولیا', icon: 'people-outline' },
  counselor_school: { label: 'ارجاع به مشاور مدرسه', icon: 'person-outline' },
  counselor_district: { label: 'ارجاع به مشاور اداره', icon: 'business-outline' },
};

// فهرست سال‌های تحصیلی: دو سال قبل تا ده سال آینده (بدون محدودیت ثابت)
export function academicYearOptions(currentJYear: number): string[] {
  const out: string[] = [];
  for (let y = currentJYear - 2; y <= currentJYear + 10; y++) out.push(`${y}-${y + 1}`);
  return out;
}

// ---------- Seed ----------
function seed(): DataShape {
  const YEAR = '1405-1406';
  const mkStudents = (rows: [string, string][]): Student[] => rows.map(([name, parentPhone]) => ({ id: uid(), name, parentPhone }));
  return {
    classes: [
      { id: 'c1', name: '۷ٰ١ الف', grade: 'هفتم', students: mkStudents([['علی رضایی','09120000001'],['محمد احمدی','09120000002'],['رضا کریمی','09120000003'],['امیر حسینی','09120000004'],['سعید مرادی','09120000005'],['مهدی نوری','09120000006'],['حسین رجبی','09120000007'],['ابوالفضل زارع','09120000008']]) },
      { id: 'c2', name: '۷ٰ٢ ب', grade: 'هفتم', students: mkStudents([['یوسف سلیمی','09120000011'],['طاها موسوی','09120000012'],['آرمین دادی','09120000013'],['سام نجفی','09120000014'],['بنیامین راد','09120000015'],['کیان اسدی','09120000016']]) },
      { id: 'c3', name: '۸ٰ١ الف', grade: 'هشتم', students: mkStudents([['محمدجواد فرهادی','09120000021'],['علیرضا قاسمی','09120000022'],['دانیال حیدری','09120000023'],['پارسا شریفی','09120000024'],['متین عباسی','09120000025']]) },
    ],
    teachers: [
      { id: uid(), name: 'آقای رحیمی', subject: 'ریاضی', phone: '09130000001', role: 'teacher' },
      { id: uid(), name: 'خانم کاظمی', subject: 'علوم', phone: '09130000002', role: 'teacher' },
      { id: uid(), name: 'آقای صادقی', subject: 'ادبیات فارسی', phone: '09130000003', role: 'deputy_edu' },
      { id: uid(), name: 'خانم یوسفی', subject: 'زبان انگلیسی', phone: '09130000004', role: 'counselor' },
    ],
    attendance: {},
    academicYears: ['1403-1404', '1404-1405', '1405-1406', '1406-1407'],
    academicYear: YEAR,
    schedule: [
      { id: uid(), day: 0, period: 1, subject: 'ریاضی', className: '۷ٰ١ الف', room: '۱۰۲', teacher: 'آقای رحیمی', year: YEAR },
      { id: uid(), day: 0, period: 2, subject: 'علوم', className: '۷ٰ٢ ب', room: '۱۰۳', teacher: 'خانم کاظمی', year: YEAR },
      { id: uid(), day: 0, period: 3, subject: 'فارسی', className: '۸ٰ١ الف', room: '۲۰۱', teacher: 'آقای صادقی', year: YEAR },
      { id: uid(), day: 1, period: 1, subject: 'عربی', className: '۷ٰ١ الف', room: '۱۰۲', teacher: '', year: YEAR },
      { id: uid(), day: 1, period: 2, subject: 'اجتماعی', className: '۸ٰ١ الف', room: '۲۰۱', teacher: '', year: YEAR },
      { id: uid(), day: 2, period: 1, subject: 'زبان انگلیسی', className: '۷ٰ٢ ب', room: '۱۰۳', teacher: 'خانم یوسفی', year: YEAR },
      { id: uid(), day: 2, period: 2, subject: 'ورزش', className: '۷ٰ١ الف', room: 'سالن', teacher: '', year: YEAR },
      { id: uid(), day: 3, period: 1, subject: 'دینی', className: '۸ٰ١ الف', room: '۲۰۱', teacher: '', year: YEAR },
    ],
    exams: [
      { id: uid(), subject: 'ریاضی', className: '۷ٰ١ الف', date: '1405-09-20', time: '10:00', type: 'مستمر', done: false },
      { id: uid(), subject: 'علوم', className: '۷ٰ٢ ب', date: '1405-09-22', time: '08:00', type: 'مستمر', done: false },
    ],
    meetings: [
      { id: uid(), parent: 'خانواده رضایی', student: 'علی رضایی', className: '۷ٰ١ الف', scope: 'student', date: '1405-09-18', time: '11:00', topic: 'پیشرفت تحصیلی', done: false },
    ],
    visits: [
      { id: uid(), name: 'آقای محمدی', reason: 'دریافت کارنامه', date: '1405-09-15', status: 'pending' },
    ],
    councils: [
      { id: 'co1', name: 'شورای مدرسه', icon: 'school-outline', members: 'مدیر، معاون آموزشی، نماینده دبیران، نماینده اولیا', sessions: [] },
      { id: 'co2', name: 'شورای دبیران', icon: 'people-outline', members: 'مدیر، معاونین، کلیه دبیران', sessions: [] },
      { id: 'co3', name: 'شورای دانش‌آموزی', icon: 'happy-outline', members: 'نمایندگان منتخب دانش‌آموزان', sessions: [] },
      { id: 'co4', name: 'انجمن اولیا و مربیان', icon: 'home-outline', members: 'مدیر، نمایندگان اولیا، نماینده معلمان', sessions: [] },
      { id: 'co5', name: 'شورای مالی', icon: 'cash-outline', members: 'مدیر، معاون اجرایی، نماینده انجمن اولیا', sessions: [] },
    ],
    events: [],
    links: [
      { id: uid(), title: 'اتوماسیون اداری استان', url: 'https://eoffice.medu.ir', icon: 'briefcase-outline' },
      { id: uid(), title: 'سامانه مای مدیو (my.medu)', url: 'https://my.medu.ir', icon: 'globe-outline' },
      { id: uid(), title: 'درگاه خدمات دولت', url: 'https://my.gov.ir', icon: 'shield-checkmark-outline' },
      { id: uid(), title: 'سامانه سیدا (sida)', url: 'https://sida.medu.ir', icon: 'grid-outline' },
      { id: uid(), title: 'شبکه رشد (roshd)', url: 'https://www.roshd.ir', icon: 'book-outline' },
    ],
    sms: [
      { id: uid(), title: 'غیبت دانش‌آموز', body: 'اولیای محترم، فرزند شما امروز در مدرسه غایب بود. لطفاً نسبت به پیگیری اقدام فرمایید. مدیریت مدرسه' },
      { id: uid(), title: 'تأخیر در ورود', body: 'اولیای محترم، فرزند شما امروز با تأخیر وارد مدرسه شد. خواهشمند است در خصوص حضور به‌موقع همکاری فرمایید. مدیریت مدرسه' },
      { id: uid(), title: 'دعوت جلسه اولیا', body: 'اولیای محترم، جهت شرکت در جلسه اولیا و مربیان دعوت می‌شوید.' },
      { id: uid(), title: 'تبریک موفقیت', body: 'کسب رتبه برتر فرزند عزیزتان را تبریک می‌گوییم.' },
    ],
    documents: [
      {
        id: 'd1',
        title: 'سند تحول بنیادین آموزش و پرورش',
        category: 'سند بالادستی',
        updated: 'آخرین نسخه مصوب شورای عالی انقلاب فرهنگی',
        summary: 'نقشه راه تحول نظام تعلیم و تربیت رسمی عمومی کشور مبتنی بر فلسفه تعلیم و تربیت اسلامی؛ شامل چشم‌انداز، اهداف، راهبردهای کلان و راهکارها.',
        url: 'https://sccr.ir',
        sections: [
          { id: 's1', title: 'چشم‌انداز', body: 'تربیت انسانی موحد، مؤمن و معتقد به معاد و آرمان‌های انقلاب اسلامی، برخوردار از وجدان کاری، انضباط، روحیه تعاون و کارآمد برای تحقق جامعه عدل مهدوی.' },
          { id: 's2', title: 'ساحت‌های شش‌گانه تربیت', body: 'ساحت تربیت اعتقادی، عبادی و اخلاقی؛ تربیت اجتماعی و سیاسی؛ تربیت زیستی و بدنی؛ تربیت زیبایی‌شناختی و هنری؛ تربیت اقتصادی و حرفه‌ای؛ تربیت علمی و فناورانه.' },
          { id: 's3', title: 'اهداف کلان', body: 'استقرار نظام اثربخش و کارآمد تعلیم و تربیت، ارتقای مستمر کیفیت، گسترش عدالت آموزشی و بهره‌مندی هوشمند از فناوری.' },
          { id: 's4', title: 'راهبردهای کلان', body: 'مدرسه‌محوری، مشارکت همه‌جانبه خانواده و نهادها، شایسته‌گزینی و توانمندسازی معلمان، و تمرکززدایی اداری و مالی.' },
        ],
      },
      {
        id: 'd2',
        title: 'آیین‌نامه اجرایی مدارس',
        category: 'آیین‌نامه',
        updated: 'آخرین ویرایش مصوب شورای عالی آموزش و پرورش',
        summary: 'ضوابط اداره مدارس شامل ارکان مدرسه، وظایف مدیر و معاونان، شوراها، حضور و غیاب، ارزشیابی و انضباط دانش‌آموزان.',
        url: 'https://www.medu.ir',
        sections: [
          { id: 's1', title: 'کلیات و تعاریف', body: 'مدرسه کانون تعلیم و تربیت و واحد اصلی نظام آموزشی است که بر اساس اهداف مصوب اداره می‌شود.' },
          { id: 's2', title: 'ارکان مدرسه', body: 'شورای مدرسه، شورای معلمان، انجمن اولیا و مربیان، شورای دانش‌آموزی و مدیر از ارکان اصلی مدرسه هستند.' },
          { id: 's3', title: 'حضور و غیاب', body: 'حضور به‌موقع دانش‌آموزان الزامی است؛ غیبت غیرموجه و تأخیر باید ثبت و به اطلاع اولیا رسانده شود.' },
          { id: 's4', title: 'ارزشیابی و انضباط', body: 'ارزشیابی پیشرفت تحصیلی بر اساس آیین‌نامه ارزشیابی و رعایت انضباط بر پایه شیوه‌نامه انضباطی انجام می‌شود.' },
        ],
      },
      {
        id: 'd3',
        title: 'قانون رسیدگی به تخلفات اداری',
        category: 'قانون',
        updated: 'قانون و آیین‌نامه اجرایی مصوب',
        summary: 'قانون ناظر بر رسیدگی به تخلفات اداری کارمندان دولت شامل تعریف تخلفات، مجازات‌ها و ساختار هیأت‌های رسیدگی.',
        url: 'https://rc.majlis.ir',
        sections: [
          { id: 's1', title: 'نمونه تخلفات اداری', body: 'اهمال و کم‌کاری، ترک خدمت، عدم رعایت حجاب و شئونات اداری، سوءاستفاده از مقام و اختلاس از مصادیق تخلف اداری است.' },
          { id: 's2', title: 'مجازات‌ها', body: 'از اخطار کتبی و توبیخ، کسر حقوق، تنزل مقام تا بازخرید، بازنشستگی اجباری و انفصال موقت یا دائم از خدمات دولتی.' },
          { id: 's3', title: 'هیأت‌های رسیدگی', body: 'رسیدگی به تخلفات توسط هیأت‌های بدوی و تجدیدنظر انجام می‌شود و آرا قابل اعتراض و پیگیری قانونی است.' },
        ],
      },
    ],
    contributions: [],
    finance: [],
    checklists: [
      { id: 'cl1', name: 'بهداشت و فضا', icon: 'sparkles-outline', items: [
        { id: uid(), text: 'نظافت کلاس‌ها، راهرو و حیاط مدرسه', status: 'none' },
        { id: uid(), text: 'نظافت سرویس‌های بهداشتی و آبخوری‌ها', status: 'none' },
        { id: uid(), text: 'وجود آب، صابون و امکانات ضروری بهداشتی', status: 'none' },
        { id: uid(), text: 'وضعیت تهویه و دمای کلاس‌ها', status: 'none' },
        { id: uid(), text: 'آماده بودن کلاس‌ها و تجهیزات موردنیاز', status: 'none' },
      ] },
      { id: 'cl2', name: 'نیروی انسانی', icon: 'people-outline', items: [
        { id: uid(), text: 'حضور به‌موقع کلیه همکاران', status: 'none' },
        { id: uid(), text: 'تعیین جانشین برای همکاران غایب', status: 'none' },
        { id: uid(), text: 'حضور عوامل اجرایی و خدماتی', status: 'none' },
      ] },
      { id: 'cl3', name: 'امور اجرایی', icon: 'clipboard-outline', items: [
        { id: uid(), text: 'بررسی نامه‌ها و مکاتبات اداری', status: 'none' },
        { id: uid(), text: 'پیگیری امور جاری و دستورکارهای روز', status: 'none' },
        { id: uid(), text: 'کنترل ایمنی و حراست مدرسه', status: 'none' },
      ] },
      { id: 'cl4', name: 'لیست خرید', icon: 'cart-outline', items: [
        { id: uid(), text: 'ملزومات بهداشتی و نظافتی', status: 'none' },
        { id: uid(), text: 'لوازم‌التحریر و اداری', status: 'none' },
      ] },
    ],
    profile: { school: 'مدیر یار', manager: 'مدیر مدرسه', level: 'دوره اول متوسطه', gender: 'male', avatarId: 'male-happy', degreeLevel: 'کارشناسی ارشد', degreeField: 'مدیریت آموزشی', degreeOrientation: '', officialYears: '', managementYears: '', phone: '', personnelCode: '', dorah: 'متوسطه اول', schoolCode: '', schoolPhone: '', spaceCode: '', nationalId: '', bankAccount: '', address: '', postalCode: '', electricBill: '', waterBill: '', gasBill: '', phoneBill: '' },
  };
}

// ---------- Context ----------
type StoreCtx = {
  theme: Theme;
  themeMode: 'system' | 'light' | 'dark';
  setThemeMode: (m: 'system' | 'light' | 'dark') => void;
  data: DataShape;
  ready: boolean;
  update: (fn: (d: DataShape) => DataShape) => void;
  resetData: () => void;
};

const Ctx = createContext<StoreCtx | null>(null);
const DATA_KEY = 'modiryar.data.v2';
const THEME_KEY = 'modiryar.theme.v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const sys = useColorScheme();
  const [data, setData] = useState<DataShape>(seed());
  const [ready, setReady] = useState(false);
  const [themeMode, setThemeModeState] = useState<'system' | 'light' | 'dark'>('system');

  useEffect(() => {
    (async () => {
      const d = await loadJSON<DataShape | null>(DATA_KEY, null);
      if (d) setData({ ...seed(), ...d });
      const tm = await loadJSON<'system' | 'light' | 'dark'>(THEME_KEY, 'system');
      setThemeModeState(tm);
      setReady(true);
    })();
  }, []);

  const update = useCallback((fn: (d: DataShape) => DataShape) => {
    setData((prev) => {
      const next = fn(prev);
      saveJSON(DATA_KEY, next);
      return next;
    });
  }, []);

  const setThemeMode = useCallback((m: 'system' | 'light' | 'dark') => {
    setThemeModeState(m);
    saveJSON(THEME_KEY, m);
  }, []);

  const resetData = useCallback(() => {
    const s = seed();
    setData(s);
    saveJSON(DATA_KEY, s);
  }, []);

  const effectiveDark = themeMode === 'system' ? sys === 'dark' : themeMode === 'dark';
  const isFemale = data.profile.gender === 'female';
  const theme = effectiveDark
    ? (isFemale ? femaleDarkTheme : darkTheme)
    : (isFemale ? femaleLightTheme : lightTheme);

  return (
    <Ctx.Provider value={{ theme, themeMode, setThemeMode, data, ready, update, resetData }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be inside StoreProvider');
  return c;
}

export { uid };
