# مدیر یار — مشخصات ماژول‌های گمشده (استخراج‌شده از ۱۷ فایل `screens/`)

۱۷ صفحه رسید (۲٬۲۳۵ خط). هیچ‌کدام به‌تنهایی اجرا نمی‌شوند، چون همه به ۱۰ ماژول داخلی ایمپورت دارند که در بسته نیستند.
این سند «قرارداد» دقیق هر ماژول است — دقیقاً همان چیزی که کد فعلی از آن‌ها می‌خواهد.

## ۱) جدول بلاک‌کننده‌ها (به ترتیب اولویت ارسال)

| # | ماژول | تعداد صفحه‌ای که بلاک می‌کند | نمادهای لازم |
|---|---|---|---|
| 1 | `components/ui.tsx` | **۱۷ / ۱۷** | `T, Card, Row, Pill, IconCircle, EmptyState, FAB, Field, SelectRow, Sheet, Dropdown, Button, useTheme, useLayout` |
| 2 | `lib/store.ts` | **۱۶ / ۱۷** | `useStore, uid, academicYearOptions` + ۱۳ تایپ |
| 3 | `components/Header.tsx` | **۱۶ / ۱۷** | `Header` |
| 4 | `lib/persian.ts` | **۱۴ / ۱۷** | ۱۱ تابع تقویم جلالی |
| 5 | `lib/voice.ts` | ۱ (`Attendance`) | `startVoice, isVoiceSupported, matchScore, VoiceHandle` |
| 6 | `lib/notify.ts` | ۱ (`Calendar`) | `scheduleAt, cancel, ensurePermission, notificationsSupported` |
| 7 | `lib/nav.ts` | ۱ (`Dashboard`) | `useNav` |
| 8 | `lib/csv.ts` | ۱ (`Sida`) | `pickTextFile, canPickFile, parseStudents` |
| 9 | `lib/backup.ts` | ۱ (`Settings`) | `shareBackup, downloadBackup, pickBackupFile, canPickBackup, shareApp` |
| 10 | `lib/avatars.ts` | ۱ (`Settings`) | `AVATARS` |

**حداقل بستهٔ قابل‌اجرا = ۴ فایل اول.** با همین چهار مورد، همهٔ ۱۷ صفحه کامپایل می‌شوند و می‌توانم پیش‌نمایش واقعی بسازم (باقی ۶ ماژول را با stub موقت پر می‌کنم).

---

## ۲) `lib/store.ts`

### هوک اصلی
```ts
useStore(): {
  data: AppData;
  update: (recipe: (draft: AppData) => AppData) => void;   // آپدیت تغییرناپذیر
  themeMode: 'light' | 'dark';
  setThemeMode: (m: 'light' | 'dark') => void;
  resetData: () => void;
}
```
مصرف در کد: `4×` فقط `{ data }` · `11×` `{ data, update }` · `1×` (Settings) همهٔ فیلدها.
`update` همیشه الگوی `update((d) => ({ ...d, ... }))` را دارد → یعنی store باید state را با نتیجهٔ تابع جایگزین کند و در AsyncStorage ذخیره کند.

### شکل `data` (۱۵ کلید تأییدشده)
```ts
type AppData = {
  profile: Profile;
  classes: ClassRecord[];
  teachers: Teacher[];
  schedule: ScheduleItem[];
  attendance: Record<string, Record<string, Record<string, AttendStatus>>>; // dayKey → classId → studentId → وضعیت
  events: CalEvent[];
  exams: Exam[];
  visits: Visit[];
  meetings: ParentMeeting[];
  councils: CouncilSession[];
  checklists: ChecklistRecord[];
  documents: DocItem[];
  links: LinkItem[];
  sms: SmsTemplate[];
  academicYear: string | number;
};
```

### `Profile` — ۲۵ فیلد که کد می‌خواند
`school` · `manager` · `avatarId` · `gender` · `level` · `dorah` · `degreeLevel` · `degreeField` · `degreeOrientation` ·
`personnelCode` · `nationalId` · `phone` · `schoolPhone` · `schoolCode` · `spaceCode` · `postalCode` · `address` ·
`bankAccount` · `officialYears` · `managementYears` · `electricBill` · `gasBill` · `waterBill` · `phoneBill`

### تایپ‌های صادراتی
`AttendStatus` (`'present' | 'absent' | 'late'`) · `CheckStatus` · `CalEvent` · `CouncilSession` · `DocItem` ·
`Exam` · `LinkItem` · `ParentMeeting` · `ScheduleItem` · `SmsTemplate` · `Student` · `StudentRecord` ·
`StudentRecordType` · `Teacher` · `RECORD_META`

فیلدهای دیده‌شده:
```ts
Student        { id, name, parentPhone, isRep? }
ClassRecord    { id, name, grade, students: Student[] }
StudentRecord  { id, type: StudentRecordType, ... }
RECORD_META: Record<StudentRecordType, { icon: string; label: string }>  // آیکون Ionicons
```

### توابع کمکی
```ts
uid(): string;
academicYearOptions: string[];   // گزینه‌های Dropdown سال تحصیلی
```

---

## ۳) `lib/persian.ts`

```ts
toJalali(gy: number, gm: number, gd: number): [number, number, number];
toGregorian(jy: number, jm: number, jd: number): [number, number, number];
todayJalali(): [number, number, number];
jalaliWeekDay(gy: number, gm: number, gd: number): number;   // 0..6 — ایندکس در jWeekDays
jalaliKey(jy: number, jm: number, jd: number): string;        // کلید یکتای روز برای attendance/events
formatJalali(jy: number, jm: number, jd: number): string;     // برچسب خوانا
jMonthLength(jy: number, jm: number): number;
toFa(n: number | string): string;                             // ارقام لاتین → فارسی
jMonths: string[];
jWeekDays: string[];
jWeekShort: string[];
```
> نکته: `jalaliKey` در `Dashboard` و `Attendance` و `Calendar` هر سه استفاده می‌شود، پس **فرمت آن باید ثابت باشد** (مثلاً `1405/09/18`) وگرنه حضور و غیاب و رویدادها به هم گره نمی‌خورند.

---

## ۴) `components/ui.tsx`

### تم
```ts
useTheme(): {
  primary, primarySoft, accent, success, warning, danger,
  bg, card, cardAlt, text, subtext, muted, border, dark
}
```
۱۴ توکن، همه با استفادهٔ واقعی (پرکاربردترین: `primary` ۱۰۸ بار، `muted` ۸۹، `subtext` ۵۱).

### چیدمان
```ts
useLayout(): { isTablet: boolean; contentWidth: number; insets: { top, bottom, left, right } }
```

### کامپوننت‌ها و پراپ‌های واقعی
```ts
T            { size?, weight?, color?, numberOfLines?, style?, children }        // ۱۶۴ بار size — پیش‌فرض فونت خوارزمی
Card         { style?, onPress?, children }
Row          { gap?, style?, children }
Pill         { label: string, color: string, bg: string }
IconCircle   { name: string, color: string, bg: string, size: number }           // Ionicons
EmptyState   { icon: string, title: string, subtitle?: string }
FAB          { onPress: () => void, icon?: string }
Field        { label: string, value: string, onChangeText: (t: string) => void, ... }
SelectRow    { options: { label: string; value: string }[], value, onChange }
Sheet        { visible: boolean, onClose: () => void, title?: string, children }
Dropdown     { options: [...], value, onChange }
Button       { label: string, icon?: string, variant?: 'soft' | 'solid' | ..., onPress, style? }
```

### `components/Header.tsx`
```ts
Header { title: string, subtitle?: string, onBack?: () => void, right?: ReactNode }
```
هدر آبی/تیره با عنوان راست‌چین، دکمهٔ بازگشت اختیاری و اسلات `right` برای اکشن (مثلاً میکروفن در Attendance).

---

## ۵) ماژول‌های تک‌مصرف

```ts
// lib/voice.ts — Attendance
startVoice(lang?: string): Promise<VoiceHandle>;
isVoiceSupported(): boolean;
matchScore(spoken: string, name: string): number;
type VoiceHandle = { stop(): void; /* … */ };

// lib/notify.ts — Calendar
scheduleAt(date: Date | number, title: string, body: string): Promise<string>;
cancel(id: string): Promise<void>;
ensurePermission(): Promise<boolean>;
notificationsSupported(): boolean;

// lib/nav.ts — Dashboard
useNav(): { openMenu?: () => void } | null;

// lib/csv.ts — Sida
pickTextFile(): Promise<string | null>;
canPickFile(): boolean;
parseStudents(text: string): Student[];

// lib/backup.ts — Settings
shareBackup(): Promise<void>;
downloadBackup(): Promise<void>;
pickBackupFile(): Promise<string | null>;
canPickBackup(): boolean;
shareApp(): Promise<void>;

// lib/avatars.ts — Settings
AVATARS: { id: string; /* … */ }[];   // با profile.avatarId نگاشت می‌شود
```

---

## ۶) مشاهده‌های ساختاری

### نقشهٔ ناوبری (استخراج‌شده از امضای همهٔ صفحه‌ها)
```ts
// تب‌ها — بدون onBack، از App.tsx پروپ نمی‌گیرند یا فقط navigate می‌گیرند
<Dashboard   navigate={(s, p?) => void} goTab={(i: number) => void} />   // تب اصلی
<Attendance  />   <Calendar />   <Schedule />                            // تب‌های بدون پروپ
<More        navigate={(s: string) => void} />                           // تب «بیشتر»

// صفحه‌های پشته‌ای — همه onBack می‌گیرند
<People onBack? navigate />  <Settings onBack />  <Sms onBack />  <Sida onBack />
<Visits onBack />  <Exams onBack />  <Links onBack />  <Meetings onBack />
<Councils onBack open={(id: string) => void} />       // open → می‌رود به CouncilDetail
<CouncilDetail councilId={string} onBack />          // از navigate('CouncilDetail', { id })
<Checklist checklistId={string} onBack />            // از navigate('Checklist', { id: c.id })
<Documents onBack />
```
- ناوبری با سوئیچ دستی در `App.tsx` است، نه `expo-router` (در deps هم نیست). پس `App.tsx` حتماً لازم است تا نگاشت `navigate('Checklist', { id }) → checklistId` را ببینم.
- `@react-navigation/native-stack` در deps هست ولی هیچ صفحه‌ای از آن ایمپورت نکرده → احتمالاً `App.tsx` استک را می‌سازد و همین پروپ‌ها را پاس می‌دهد.
- رابط دو حالت دارد: `isTablet` و `contentWidth` (maxWidth مرکزی) → طراحی واکنش‌گرا، مناسب نسخهٔ وب/ویندوز.
- تقویم: کاملاً جلالی، با `jalaliKey` به‌عنوان کلید ذخیره‌سازی.
- حالت تاریک: `themeMode` در store است و `theme.dark` وجود دارد → صفحه‌ها از `useTheme()` رنگ می‌گیرند، پس سوییچ تم در `ui.tsx` پیاده شده.
