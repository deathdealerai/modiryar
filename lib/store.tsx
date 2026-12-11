import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { loadJSON, saveJSON, loadRaw, saveJSONStrict, onStorageError, storageUsage, flushWrites, StorageError } from './storage';
import { todayKeyJ, tomorrowKeyJ, shiftKey } from './persian';
import { Theme, themeForAvatar } from './theme';

// ---------- Types ----------
export type StudentRecordType = 'absence' | 'late' | 'visit' | 'counselor_school' | 'counselor_district';
export type StudentRecord = { id: string; type: StudentRecordType; date: string; note?: string };
/** وضعیت‌های خاص هر دانش‌آموز (چندانتخابی) */
export type StudentFlags = {
  illness?: boolean;    // بیماری خاص
  medication?: boolean; // مصرف دارو
  divorce?: boolean;    // متارکهٔ والدین
  orphan?: boolean;     // یتیم
  covered?: boolean;    // تحت پوشش
};

export const STUDENT_FLAGS: { key: keyof StudentFlags; label: string; icon: string; color: string }[] = [
  { key: 'illness', label: 'بیماری خاص', icon: 'medkit-outline', color: '#C2410C' },
  { key: 'medication', label: 'مصرف دارو', icon: 'bandage-outline', color: '#B45309' },
  { key: 'divorce', label: 'متارکهٔ والدین', icon: 'heart-dislike-outline', color: '#8B6CE0' },
  { key: 'orphan', label: 'یتیم', icon: 'flower-outline', color: '#4B7BE5' },
  { key: 'covered', label: 'تحت پوشش', icon: 'shield-checkmark-outline', color: '#0B6B3A' },
];

/** یادداشت تاریخ‌دار برای دانش‌آموز یا پرسنل */
export type DatedNote = { id: string; date: string; text: string };
/** یادداشت صوتی جلسه با اولیا — به نام دانش‌آموز ذخیره می‌شود */
export type AudioNote = { id: string; studentName: string; date: string; uri: string; durationSec?: number; title?: string };

export type Student = {
  id: string;
  name: string;
  fatherName?: string;   // نام پدر
  parentPhone?: string;
  nationalId?: string;
  isRep?: boolean;
  records?: StudentRecord[];
  birthDate?: string;
  flags?: StudentFlags;
  /** یادداشت‌های تاریخ‌دار */
  notes?: DatedNote[];
};
export type SchoolClass = { id: string; name: string; grade?: string; students: Student[] };
export type PersonnelRole =
  | 'manager'           // مدیر مدرسه
  | 'deputy_edu'       // معاون آموزشی
  | 'deputy_culture'   // معاون پرورشی
  | 'deputy_admin'     // معاون اجرایی
  | 'counselor'        // مشاور
  | 'health'           // مربی بهداشت
  | 'teacher'          // دبیر
  | 'servant';         // خدمتگزار

export type Teacher = {
  id: string;
  name: string;          // نام و نام خانوادگی (نمایشی)
  firstName?: string;
  lastName?: string;
  subject: string;       // درس تخصصی
  phone: string;
  role?: PersonnelRole;
  nationalId?: string;   // کد ملی
  personnelCode?: string;// کد پرسنلی
  fatherName?: string;   // نام پدر
  birthDate?: string;    // تاریخ تولد شمسی: 1360-05-12
  /** یادداشت‌های تاریخ‌دار */
  notes?: DatedNote[];
};

export const PERSONNEL_ROLES: { key: PersonnelRole; label: string; icon: string }[] = [
  { key: 'manager', label: 'مدیر', icon: 'shield-checkmark-outline' },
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
export type Exam = {
  id: string; subject: string; className: string; date: string; time: string; type: string; done: boolean;
  /** سال تحصیلی (برای جداکردن امتحان‌های سال‌های گذشته) */
  year?: string;
};
export type ParentMeeting = {
  id: string; parent: string; student: string; className?: string; year?: string;
  scope: 'student' | 'class'; date: string; time: string; topic: string; done: boolean;
  /** یادداشت‌های صوتی جلسه (به نام دانش‌آموز) */
  audioNotes?: AudioNote[];
  /** متن یادداشت جلسه */
  notes?: string;
};
export type Visit = { id: string; name: string; reason: string; date: string; status: 'pending' | 'done'; year?: string };
export type MinuteItem = { id: string; text: string };
export type Council = {
  id: string;
  name: string;
  icon: string;
  members: string;
  sessions: CouncilSession[];
  /** اعضای انتخاب‌شده از فهرست پرسنل */
  memberIds?: string[];
  /** اعضای انتخاب‌شده از فهرست دانش‌آموزان */
  studentMemberIds?: string[];
  /** نوع منبع اعضا: پرسنل / دانش‌آموز / هر دو */
  memberSource?: 'personnel' | 'students' | 'both';
};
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
export type MoneyCategory = { id: string; name: string; color: string };
export type Receipt = { id: string; categoryId: string; title: string; amount: number; dateKey: string; note?: string; year?: string };
export type Payment = {
  id: string;
  categoryId: string;
  title: string;
  amount: number;
  dateKey: string;
  invoiceNo?: string;
  photo?: string;
  note?: string;
  year?: string;
};
export type Contribution = { id: string; studentId: string; classId: string; amount: number; dateKey: string; note?: string; year?: string };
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
  year?: string;        // سال تحصیلی
};

export type VisitScale = 0 | 1 | 2 | 3 | 4; // عالی، خوب، متوسط، ضعیف، نیازمند تذکر
export type VisitExtraItem = { id: string; label: string };
/** گزارش بازدید از کلاس (مشاهدهٔ کلاس توسط مدیر) */
export type ClassVisit = {
  id: string;
  dateKey: string;          // تاریخ بازدید (شمسی)
  year?: string;            // سال تحصیلی
  classId: string;
  className: string;
  teacherId: string;
  teacherName: string;
  ratings: Record<string, VisitScale>;   // شناسهٔ مورد → مقیاس
  customItems: VisitExtraItem[];
  strengths: string;        // نقاط قوت و کارهای خلاقانه
  improvements: string;     // این موارد اصلاح شود
  createdAt?: number;
};

/** اولویت کار در «برنامه ریزی» */
export type PlannerPriority = 'high' | 'medium' | 'low';
/** وضعیت اجرای کار */
export type PlannerStatus = 'todo' | 'doing' | 'done';
/** ارزیابی کار پس از اجرا (۱ تا ۵) */
export type PlannerEval = 0 | 1 | 2 | 3 | 4 | 5;

/** یک کار در پلنر حرفه‌ای مدیر */
export type PlannerTask = {
  id: string;
  title: string;              // عنوان کار
  note?: string;              // توضیح
  priority: PlannerPriority;  // اولویت
  status: PlannerStatus;      // وضعیت
  startDate?: string;         // شروع بازهٔ زمانی (شمسی YYYY-MM-DD)
  dueDate?: string;           // پایان بازه / تاریخ اجرا
  assigneeId?: string;        // مسئول اجرا از پرسنل مدرسه
  assigneeName?: string;      // نام مسئول (برای نمایش سریع)
  rating?: PlannerEval;       // ارزیابی کار
  evalNote?: string;          // توضیح ارزیابی
  createdAt?: number;
  doneAt?: number;
};

export const PLANNER_PRIORITIES: { key: PlannerPriority; label: string; color: string; icon: string }[] = [
  { key: 'high', label: 'بالا', color: '#DC2626', icon: 'flame-outline' },
  { key: 'medium', label: 'متوسط', color: '#D97706', icon: 'alert-circle-outline' },
  { key: 'low', label: 'پایین', color: '#0E9F6E', icon: 'leaf-outline' },
];

export const PLANNER_STATUSES: { key: PlannerStatus; label: string; color: string; icon: string }[] = [
  { key: 'todo', label: 'در انتظار', color: '#6B7280', icon: 'ellipse-outline' },
  { key: 'doing', label: 'در حال اجرا', color: '#2563EB', icon: 'play-circle-outline' },
  { key: 'done', label: 'انجام‌شده', color: '#0E9F6E', icon: 'checkmark-circle-outline' },
];

export type CalendarSettings = {
  mode: 'jalali' | 'gregorian';      // تقویم پیش‌فرض
  weekStart: 'saturday' | 'sunday';  // شروع هفته
  showOccasions: boolean;            // نمایش مناسبت‌ها
  persianDigits: boolean;            // ارقام فارسی
  alarmVibrate: boolean;             // ویبرهٔ آلارم
  alarmSound: boolean;               // صدای آلارم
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
  incomeCategories: MoneyCategory[];
  expenseCategories: MoneyCategory[];
  receipts: Receipt[];
  payments: Payment[];
  calendarSettings: CalendarSettings;
  classVisits: ClassVisit[];
  /** کارهای پلنر «برنامه ریزی» */
  plans?: PlannerTask[];
  /** ترتیب دلخواه بخش «سایر امکانات» در منوی همبرگری (برچسب‌ها) */
  moduleOrder?: string[];
  profile: { school: string; manager: string; level?: string; gender?: 'male' | 'female'; avatarId?: string; degreeLevel?: string; degreeField?: string; degreeOrientation?: string; officialYears?: string; managementYears?: string; phone?: string; personnelCode?: string; dorah?: string; schoolCode?: string; schoolPhone?: string; spaceCode?: string; nationalId?: string; bankAccount?: string; address?: string; postalCode?: string; electricBill?: string; waterBill?: string; gasBill?: string; phoneBill?: string };
};

const uid = (): string => {
  try {
    const c: any = (globalThis as any).crypto;
    if (c?.randomUUID) return c.randomUUID().replace(/-/g, '').slice(0, 12);
    if (c?.getRandomValues) {
      const b = new Uint8Array(8);
      c.getRandomValues(b);
      return Array.from(b, (x: number) => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
    }
  } catch {
    // ادامه با روش قدیمی
  }
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
};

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
  const mkStudents = (rows: [string, string][], bdFirst = false): Student[] => rows.map(([name, parentPhone], i) => ({ id: uid(), name, parentPhone, ...(bdFirst && i === 0 ? { birthDate: bd(1390) } : {}) }));
  const TODAY = todayKeyJ();
  const TOMORROW = tomorrowKeyJ();
  const [, TM, TD] = TODAY.split('-');       // ماه و روزِ امروز برای تولد نمونه
  const bd = (year: number) => `${year}-${TM}-${TD}`;
  const shift = (n: number) => shiftKey(TODAY, n);
  return {
    classes: [
      { id: 'c1', name: '۷ٰ١ الف', grade: 'هفتم', students: mkStudents([['علی رضایی','09120000001'],['محمد احمدی','09120000002'],['رضا کریمی','09120000003'],['امیر حسینی','09120000004'],['سعید مرادی','09120000005'],['مهدی نوری','09120000006'],['حسین رجبی','09120000007'],['ابوالفضل زارع','09120000008']], true) },
      { id: 'c2', name: '۷ٰ٢ ب', grade: 'هفتم', students: mkStudents([['یوسف سلیمی','09120000011'],['طاها موسوی','09120000012'],['آرمین دادی','09120000013'],['سام نجفی','09120000014'],['بنیامین راد','09120000015'],['کیان اسدی','09120000016']]) },
      { id: 'c3', name: '۸ٰ١ الف', grade: 'هشتم', students: mkStudents([['محمدجواد فرهادی','09120000021'],['علیرضا قاسمی','09120000022'],['دانیال حیدری','09120000023'],['پارسا شریفی','09120000024'],['متین عباسی','09120000025']]) },
    ],
    teachers: [
      { id: uid(), name: 'آقای رحیمی', subject: 'ریاضی', phone: '09130000001', role: 'teacher' },
      { id: uid(), name: 'خانم کاظمی', subject: 'علوم', phone: '09130000002', role: 'teacher', birthDate: bd(1368) },
      { id: uid(), name: 'مهدی همتی علمدارلو', subject: '', phone: '', role: 'manager', firstName: 'مهدی', lastName: 'همتی علمدارلو' },
      { id: uid(), name: 'آقای صادقی', subject: 'ادبیات فارسی', phone: '09130000003', role: 'deputy_edu', birthDate: `${1362}-${TM}-${String((Number(TD) % 28) + 1).padStart(2, '0')}` },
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
      { id: uid(), subject: 'ریاضی', className: '۷ٰ١ الف', date: TODAY, time: '10:00', type: 'مستمر', done: false },
      { id: uid(), subject: 'علوم', className: '۷ٰ٢ ب', date: TOMORROW, time: '08:00', type: 'مستمر', done: false },
      { id: uid(), subject: 'ادبیات فارسی', className: '۸ٰ١ الف', date: shift(4), time: '11:00', type: 'پایانی', done: false },
    ],
    meetings: [
      { id: uid(), parent: 'خانواده رضایی', student: 'علی رضایی', className: '۷ٰ١ الف', scope: 'student', date: '1405-09-18', time: '11:00', topic: 'پیشرفت تحصیلی', done: false },
    ],
    visits: [
      { id: uid(), name: 'آقای محمدی', reason: 'دریافت کارنامه', date: '1405-09-15', status: 'pending' },
    ],
    councils: [
      { id: 'co1', name: 'شورای مدرسه', icon: 'school-outline', members: '', memberSource: 'personnel', memberIds: [], studentMemberIds: [],
        sessions: [
          { id: 'se1', title: 'جلسهٔ شمارهٔ ۱ — آغاز سال تحصیلی', date: TODAY,
            agenda: 'برنامهٔ هفتگی، نظم و انضباط، فعالیت‌های پرورشی',
            attendees: 'مدیر، معاون آموزشی، معاون پرورشی، نمایندهٔ دبیران',
            absentees: '',
            decisions: [
              { id: 'd1', text: 'برنامهٔ هفتگی کلاس‌ها تا پایان هفته ابلاغ شود.' },
              { id: 'd2', text: 'شورای دانش‌آموزی تا نیمهٔ آذر تشکیل شود.' },
              { id: 'd3', text: 'گزارش ماهانهٔ فعالیت‌ها به اداره ارسال گردد.' },
            ] },
        ] },
      { id: 'co2', name: 'شورای دبیران', icon: 'people-outline', members: '', sessions: [], memberSource: 'personnel', memberIds: [], studentMemberIds: [] },
      { id: 'co3', name: 'شورای دانش‌آموزی', icon: 'happy-outline', members: '', sessions: [], memberSource: 'students', memberIds: [], studentMemberIds: [] },
      { id: 'co4', name: 'انجمن اولیا و مربیان', icon: 'home-outline', members: 'مدیر، نمایندگان اولیا، نماینده معلمان', sessions: [] },
      { id: 'co5', name: 'شورای مالی', icon: 'cash-outline', members: 'مدیر، معاون اجرایی، نماینده انجمن اولیا', sessions: [] },
    ],
    events: [
      { id: 'ev1', dateKey: TODAY, title: 'جلسهٔ شورای دبیران', type: 'event', time: '10:00' },
      { id: 'ev2', dateKey: TODAY, title: 'بازدید از کلاس‌های پایهٔ هفتم', type: 'event', time: '08:30' },
      { id: 'ev3', dateKey: TODAY, title: 'یادآوری ارسال آمار به منطقه', type: 'alarm', time: '12:30' },
      { id: 'ev4', dateKey: TOMORROW, title: 'بازدید کارشناس اداره', type: 'event', time: '09:30' },
      { id: 'ev5', dateKey: TOMORROW, title: 'جلسهٔ اولیا و مربیان', type: 'event', time: '17:00' },
      { id: 'ev6', dateKey: shift(3), title: 'مسابقهٔ قرآن و عترت', type: 'event', time: '09:00' },
    ],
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
    incomeCategories: [
      { id: 'ic1', name: 'مشارکت مردمی', color: '#8FD3B0' },
      { id: 'ic2', name: 'سرانهٔ دولتی', color: '#9CC7F7' },
      { id: 'ic3', name: 'خیّرین', color: '#F7C8A3' },
      { id: 'ic4', name: 'سایر دریافتی‌ها', color: '#C9BEF2' },
    ],
    expenseCategories: [
      { id: 'ec1', name: 'ملزومات بهداشتی', color: '#F3B0B0' },
      { id: 'ec2', name: 'وسایل ورزشی', color: '#A8D5F5' },
      { id: 'ec3', name: 'لوازم‌التحریر', color: '#F7E3A3' },
      { id: 'ec4', name: 'دفاتر اداری و نشریات', color: '#C9BEF2' },
      { id: 'ec5', name: 'تعمیر و نگهداری', color: '#F5BEDC' },
      { id: 'ec6', name: 'خرید تجهیزات', color: '#A9DFC9' },
      { id: 'ec7', name: 'کرایه', color: '#F2CBA6' },
      { id: 'ec8', name: 'بیمه‌ها', color: '#B4C7F7' },
      { id: 'ec9', name: 'سایر پرداخت‌ها', color: '#D2D2D2' },
    ],
    receipts: [],
    payments: [],
    calendarSettings: { mode: 'jalali', weekStart: 'saturday', showOccasions: true, persianDigits: true, alarmVibrate: true, alarmSound: true },
    classVisits: [],
    plans: [
      { id: uid(), title: 'برگزاری جلسهٔ شورای معلمان', note: 'دستورکار: بررسی نتایج آزمون‌های مستمر', priority: 'high', status: 'doing', startDate: TODAY, dueDate: TOMORROW, rating: 0 },
      { id: uid(), title: 'تهیهٔ گزارش ماهانهٔ حضور و غیاب', priority: 'medium', status: 'todo', startDate: TOMORROW, dueDate: shift(5), rating: 0 },
    ],
    checklists: [
      { id: 'cl1', name: 'بهداشت و فضا', icon: 'sparkles-outline', items: [
        { id: uid(), text: 'نظافت کلاس‌ها، راهرو و حیاط مدرسه', status: 'none' },
        { id: uid(), text: 'نظافت سرویس‌های بهداشتی و آبخوری‌ها', status: 'none' },
        { id: uid(), text: 'وجود آب، صابون و امکانات ضروری بهداشتی', status: 'none' },
        { id: uid(), text: 'وضعیت تهویه و دمای کلاس‌ها', status: 'none' },
        { id: uid(), text: 'آماده بودن کلاس‌ها و تجهیزات موردنیاز', status: 'none' },
        { id: uid(), text: 'کپسول آتش‌نشانی تاریخ دارد (شارژ و اعتبار)', status: 'none' },
        { id: uid(), text: 'فضاهای پرخطر ایمن‌سازی شده‌اند', status: 'none' },
        { id: uid(), text: 'جعبهٔ کمک‌های اولیه کامل است', status: 'none' },
      ] },
      { id: 'cl2', name: 'نیروی انسانی', icon: 'people-outline', items: [
        { id: uid(), text: 'حضور به‌موقع کلیه همکاران', status: 'none' },
        { id: uid(), text: 'تعیین جانشین برای همکاران غایب', status: 'none' },
        { id: uid(), text: 'حضور عوامل اجرایی و خدماتی', status: 'none' },
        { id: uid(), text: 'ثبت غیبت‌ها', status: 'none' },
        { id: uid(), text: 'اطلاع‌رسانی غیبت‌ها به اولیا', status: 'none' },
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

// ---------- Migration ----------
/**
 * موارد الزامی چک‌لیست‌ها که در نسخه‌های قبلی نبوده‌اند.
 * هنگام بارگذاری داده‌های قبلی، این موارد فقط «افزوده» می‌شوند؛
 * وضعیت آیتم‌های موجود کاربر دست‌نخورده می‌ماند.
 */
const REQUIRED_CHECKLIST_ITEMS: Record<string, string[]> = {
  cl1: [
    'کپسول آتش‌نشانی تاریخ دارد (شارژ و اعتبار)',
    'فضاهای پرخطر ایمن‌سازی شده‌اند',
    'جعبهٔ کمک‌های اولیه کامل است',
  ],
  cl2: [
    'ثبت غیبت‌ها',
    'اطلاع‌رسانی غیبت‌ها به اولیا',
  ],
};

const AVATAR_ID_SET = ['male-serious', 'male-thoughtful', 'male-happy', 'female-serious', 'female-thoughtful', 'female-happy'];

/** بخش‌هایی که «پیکربندی»اند و اگر نبودند، مقدار پیش‌فرض می‌گیرند */
const CONFIG_KEYS = ['calendarSettings', 'incomeCategories', 'expenseCategories', 'academicYears', 'profile'] as const;
/** بخش‌هایی که «رکورد کاربر»اند؛ برای کاربر قدیمی هرگز با داده‌ی نمونه پر نمی‌شوند */
const RECORD_KEYS = [
  'classes', 'teachers', 'attendance', 'schedule', 'exams', 'meetings', 'visits', 'councils',
  'events', 'links', 'sms', 'documents', 'checklists', 'contributions', 'finance', 'receipts',
  'payments', 'classVisits', 'plans', 'moduleOrder',
] as const;

/**
 * ارتقای داده‌های ذخیره‌شدهٔ کاربر به ساختار نسخهٔ جاری (بدون از دست رفتن اطلاعات)
 *
 * نکتهٔ مهم (رفع باگ): پایهٔ مهاجرت دیگر «داده‌های نمونه» نیست؛
 * اگر بخشی از داده نزد کاربر نبود، خالی می‌ماند تا داده‌ی نمونه با
 * اطلاعات واقعی مدرسه قاطی نشود. داده‌های نمونه فقط در نصب تازه می‌آید.
 */
export function migrate(loaded: Partial<DataShape> & Record<string, any>): DataShape {
  const defaults = seed();
  const base = { ...defaults } as DataShape & Record<string, any>;

  // رکوردهای کاربر: فقط همان چیزی که داشت، وگرنه خالی
  RECORD_KEYS.forEach((k) => {
    const v = (loaded as any)[k];
    (base as any)[k] = Array.isArray(v) ? v : [];
  });
  // پیکربندی‌ها: اگر نبود، پیش‌فرض
  CONFIG_KEYS.forEach((k) => {
    const v = (loaded as any)[k];
    (base as any)[k] = v != null ? v : (defaults as any)[k];
  });
  // سایر کلیدهای ناشناخته (سازگاری به‌جلو)
  Object.keys(loaded || {}).forEach((k) => {
    if (!(k in (base as any))) (base as any)[k] = (loaded as any)[k];
  });

  base.academicYear = typeof loaded.academicYear === 'string' && loaded.academicYear
    ? loaded.academicYear
    : defaults.academicYear;

  // ۱) آیتم‌های تازهٔ چک‌لیست‌ها (فقط افزودن، بدون تغییر وضعیت موجود)
  if (Array.isArray(base.checklists)) {
    base.checklists = base.checklists.map((c) => {
      const required = REQUIRED_CHECKLIST_ITEMS[c.id];
      if (!required || !Array.isArray(c.items)) return c;
      const have = new Set(c.items.map((i) => (i.text || '').trim()));
      const missing = required.filter((t) => !have.has(t));
      if (!missing.length) return c;
      return { ...c, items: [...c.items, ...missing.map((t) => ({ id: uid(), text: t, status: 'none' as const }))] };
    });
  }

  // ۲) پلنر: کاربر قدیمی با پلنر خالی شروع می‌کند
  if (!Array.isArray((loaded as any).plans)) base.plans = [];

  // ۳) سال تحصیلی روی رکوردهای تاریخ‌دار (امتحان، جلسه، بازدید، مالی، بازدید کلاس)
  const Y = base.academicYear;
  const stamp = <T extends { year?: string }>(list: T[] | undefined): T[] =>
    (list || []).map((r) => (r && !r.year ? { ...r, year: Y } : r));
  base.exams = stamp(base.exams);
  base.meetings = stamp(base.meetings);
  base.visits = stamp(base.visits);
  base.receipts = stamp(base.receipts);
  base.payments = stamp(base.payments);
  base.contributions = stamp(base.contributions);
  base.finance = stamp(base.finance);
  base.classVisits = stamp(base.classVisits);

  // ۴) آواتار معتبر
  const gender: 'male' | 'female' = base.profile?.gender === 'female' ? 'female' : 'male';
  const avatar = base.profile?.avatarId;
  if (!avatar || !AVATAR_ID_SET.includes(avatar)) {
    base.profile = { ...(base.profile as any), gender, avatarId: gender === 'female' ? 'female-happy' : 'male-happy' };
  }

  return base as DataShape;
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
  /** آخرین خطای ذخیره‌سازی (برای نمایش نوار هشدار) */
  saveError: StorageError | null;
  clearSaveError: () => void;
  /** حجم تقریبی دادهٔ ذخیره‌شده روی دستگاه (کیلوبایت) */
  storageKB: number;
};

const Ctx = createContext<StoreCtx | null>(null);

/**
 * ذخیره‌سازی بخش‌بخشی (نسخهٔ ۱٫۰٫۱۰):
 * هر بخش داده کلید جدا دارد؛ یک بخش بزرگ (مثل یادداشت‌های صوتی یا مالی)
 * دیگر ذخیرهٔ بقیهٔ داده‌ها را گروگان نمی‌گیرد و حجم هر نوشتن کوچک است.
 */
const DATA_PREFIX = 'modiryar.v3.';
const LEGACY_KEY = 'modiryar.data.v2';
const THEME_KEY = 'modiryar.theme.v1';
/** کلیدهایی که جدا ذخیره می‌شوند (بقیهٔ کلیدهای DataShape خودکار پوشش داده می‌شوند) */
const SECTION_KEYS = [
  'classes', 'teachers', 'attendance', 'schedule', 'academicYears', 'academicYear',
  'exams', 'meetings', 'visits', 'councils', 'events', 'links', 'sms', 'documents',
  'checklists', 'contributions', 'finance', 'incomeCategories', 'expenseCategories',
  'receipts', 'payments', 'calendarSettings', 'classVisits', 'plans', 'moduleOrder', 'profile',
] as const;

const sectionKey = (k: string) => DATA_PREFIX + k;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const sys = useColorScheme();
  const [data, setData] = useState<DataShape>(seed());
  const [ready, setReady] = useState(false);
  const [themeMode, setThemeModeState] = useState<'system' | 'light' | 'dark'>('system');
  const [saveError, setSaveError] = useState<StorageError | null>(null);
  const [storageKB, setStorageKB] = useState(0);

  // هر خطای ذخیره‌سازی به کاربر نشان داده می‌شود (قبلاً بی‌صدا نادیده گرفته می‌شد)
  useEffect(() => onStorageError((e) => setSaveError(e)), []);

  useEffect(() => {
    (async () => {
      try {
        const pairs = await Promise.all(
          SECTION_KEYS.map(async (k) => [k, await loadJSON<any>(sectionKey(k), undefined)] as const)
        );
        const found = pairs.filter(([, v]) => v !== undefined);
        if (found.length) {
          const loaded: Record<string, any> = {};
          found.forEach(([k, v]) => { loaded[k] = v; });
          setData(migrate(loaded as any));
        } else {
          // مهاجرت از نسخهٔ قدیمی: یک blob بزرگ
          const raw = await loadRaw(LEGACY_KEY);
          if (raw) {
            try {
              const legacy = JSON.parse(raw) as Partial<DataShape>;
              const migrated = migrate(legacy);
              setData(migrated);
              // همان لحظه به ساختار بخش‌بخشی منتقل کن
              await Promise.all(
                SECTION_KEYS.map((k) => saveJSONStrict(sectionKey(k), (migrated as any)[k]))
              );
            } catch {
              setData(seed());
            }
          } else {
            setData(seed()); // نصب تازه: داده‌های نمونهٔ آموزشی
            await Promise.all(
              SECTION_KEYS.map((k) => saveJSONStrict(sectionKey(k), (seed() as any)[k]))
            );
          }
        }
        const tm = await loadJSON<'system' | 'light' | 'dark'>(THEME_KEY, 'system');
        setThemeModeState(tm);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const update = useCallback((fn: (d: DataShape) => DataShape) => {
    setData((prev) => {
      const next = fn(prev);
      // فقط بخش‌هایی که واقعاً تغییر کرده‌اند نوشته می‌شوند
      SECTION_KEYS.forEach((k) => {
        if ((next as any)[k] !== (prev as any)[k]) {
          void saveJSON(sectionKey(k), (next as any)[k]);
        }
      });
      return next;
    });
  }, []);

  const setThemeMode = useCallback((m: 'system' | 'light' | 'dark') => {
    setThemeModeState(m);
    void saveJSON(THEME_KEY, m, 0);
  }, []);

  const resetData = useCallback(() => {
    const s = seed();
    setData(s);
    SECTION_KEYS.forEach((k) => void saveJSON(sectionKey(k), (s as any)[k], 0));
  }, []);

  const clearSaveError = useCallback(() => setSaveError(null), []);

  // هنگام رفتن برنامه به پس‌زمینه، نوشتن‌های معلق فوراً انجام شوند (جلوگیری از گم‌شدن آخرین تغییر)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') void flushWrites();
    });
    return () => sub.remove();
  }, []);

  // سنجش دوره‌ای حجم داده (برای هشدار نزدیک‌شدن به سهمیه)
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const calc = async () => {
      const kb = await storageUsage();
      if (alive) setStorageKB(kb);
    };
    void calc();
    const id = setInterval(calc, 120000);
    return () => { alive = false; clearInterval(id); };
  }, [ready, data]);

  const effectiveDark = themeMode === 'system' ? sys === 'dark' : themeMode === 'dark';
  // هر آواتار تم رنگی خودش را دارد (آواتار سوم هر جنس = ظاهر فعلی برنامه)
  const theme = themeForAvatar(data.profile.avatarId, data.profile.gender, effectiveDark);

  return (
    <Ctx.Provider value={{ theme, themeMode, setThemeMode, data, ready, update, resetData, saveError, clearSaveError, storageKB }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be inside StoreProvider');
  return c;
}

export { uid, sectionKey, SECTION_KEYS };

/* ------------------------------------------------------------------ */
/* ابزار سال تحصیلی — پیاده‌سازی خالص در lib/yearFilter.ts                */
/* ------------------------------------------------------------------ */
export { inYear, filterYear } from './yearFilter';
