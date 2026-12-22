/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * مدل داده — تایپ‌ها و ثابت‌های دامنه (بدون منطق، بدون UI، بدون ذخیره‌سازی)
 * ------------------------------------------------------------------ */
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
  { key: 'divorce', label: 'متارکهٔ والدین', icon: 'heart-dislike-outline', color: '#5E9195' },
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
export type AttendStatus = 'present' | 'absent' | 'late';
export type AttendanceDay = Record<string, Record<string, AttendStatus>>; // classId -> studentId -> status, per dateKey

export type ScheduleItem = {
  id: string;
  day: number;        // ۰ = شنبه … ۵ = پنجشنبه
  period: number;     // ۱ = زنگ اول …
  subject: string;    // نام درس
  className: string;  // نام کلاس (برای سازگاری با دادهٔ قدیمی)
  classId?: string;   // شناسهٔ کلاس (نسخهٔ ۱٫۰٫۱۳)
  room: string;
  teacher?: string;   // نام دبیر
  teacherId?: string; // شناسهٔ دبیر از فهرست پرسنل
  year: string;
};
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
/**
 * وضعیت چک‌لیست‌ها به تفکیک روز (رفع اشتباه «تیک دیروز در فهرست امروز»)
 * dateKey → checklistId → itemId → وضعیت
 */
export type ChecklistDays = Record<string, Record<string, Record<string, CheckStatus>>>;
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

/** وضعیت پیگیری یک غیبت: پیام فرستاده شد / تماس شد / حل شد */
export type FollowUpStatus = 'messaged' | 'called' | 'resolved';
export type FollowUpChannel = 'sms' | 'call' | 'inperson';
/** یک رکورد پیگیری برای هر (روز، کلاس، دانش‌آموز) — شناسه: dateKey|classId|studentId */
export type FollowUp = {
  id: string;
  /** تاریخ شمسی غیبت: 1405-09-28 */
  date: string;
  classId: string;
  studentId: string;
  status: FollowUpStatus;
  channel?: FollowUpChannel;
  note?: string;
  /** زمان ثبت پیگیری (میلی‌ثانیه) */
  at: number;
};

export type DataShape = {
  classes: SchoolClass[];
  teachers: Teacher[];
  attendance: Record<string, AttendanceDay>; // dateKey -> {classId -> {studentId -> status}}
  schedule: ScheduleItem[];
  /** تعداد زنگ‌های روز برای هر کلاس (شناسهٔ کلاس → تعداد)؛ پیش‌فرض ۵ */
  schedulePeriods?: Record<string, number>;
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
  /** وضعیت روزبه‌روز آیتم‌های چک‌لیست */
  checklistDays?: ChecklistDays;
  contributions: Contribution[];
  finance: FinanceEntry[];
  incomeCategories: MoneyCategory[];
  expenseCategories: MoneyCategory[];
  receipts: Receipt[];
  payments: Payment[];
  calendarSettings: CalendarSettings;
  classVisits: ClassVisit[];
  /** پروندهٔ پیگیری غیبت — یک رکورد برای هر غیبت پیگیری‌شده */
  followups?: FollowUp[];
  /** کارهای پلنر «برنامه ریزی» */
  plans?: PlannerTask[];
  /** ترتیب دلخواه بخش «سایر امکانات» در منوی همبرگری (برچسب‌ها) */
  moduleOrder?: string[];
  /**
   * شناسنامهٔ داده‌های نمونه: شناسهٔ رکوردهایی که `seed()` ساخته است.
   * «حذف داده‌های نمونه» فقط همین شناسه‌ها را پاک می‌کند تا محتوای
   * ساختهٔ کاربر (دانش‌آموزان واردشده، صورت‌جلسه‌ها، کارها…) از بین نرود.
   */
  sampleIds?: Partial<Record<'classes' | 'students' | 'teachers' | 'schedule' | 'exams' | 'meetings' | 'visits' | 'sessions' | 'events' | 'documents' | 'links' | 'sms' | 'plans' | 'receipts' | 'payments' | 'contributions' | 'finance' | 'classVisits', string[]>>;
  profile: { school: string; manager: string; level?: string; gender?: 'male' | 'female'; avatarId?: string; degreeLevel?: string; degreeField?: string; degreeOrientation?: string; officialYears?: string; managementYears?: string; phone?: string; personnelCode?: string; dorah?: string; schoolCode?: string; schoolPhone?: string; spaceCode?: string; nationalId?: string; bankAccount?: string; address?: string; postalCode?: string; electricBill?: string; waterBill?: string; gasBill?: string; phoneBill?: string };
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

