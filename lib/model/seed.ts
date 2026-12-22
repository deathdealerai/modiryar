/**
 * مدیریار — دستیار مدیریت مدرسه
 * طراحی و توسعه: مهدی همتی علمدارلو (Mahdi Hemmati Alamdarloo)
 * © ۱۴۰۵ — کلیه حقوق محفوظ است.
 */
/* ------------------------------------------------------------------ *
 * دادهٔ نمونه (فقط برای نصب تازه) — منطق مهاجرت در migrate.ts است
 * ------------------------------------------------------------------ */
import { uid } from './ids';
import { todayKeyJ, tomorrowKeyJ, shiftKey } from '../persian';
import type { DataShape, Student } from './types';

// ---------- Seed ----------
export function seed(): DataShape {
  const YEAR = '1405-1406';
  const mkStudents = (rows: [string, string][], bdFirst = false): Student[] => rows.map(([name, parentPhone], i) => ({ id: uid(), name, parentPhone, ...(bdFirst && i === 0 ? { birthDate: bd(1390) } : {}) }));
  const TODAY = todayKeyJ();
  const TOMORROW = tomorrowKeyJ();
  const [, TM, TD] = TODAY.split('-');       // ماه و روزِ امروز برای تولد نمونه
  const bd = (year: number) => `${year}-${TM}-${TD}`;
  const shift = (n: number) => shiftKey(TODAY, n);
  const data: DataShape = {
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
    schedulePeriods: {},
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
      { id: 'ic4', name: 'سایر دریافتی‌ها', color: '#CFE6E8' },
    ],
    expenseCategories: [
      { id: 'ec1', name: 'ملزومات بهداشتی', color: '#F3B0B0' },
      { id: 'ec2', name: 'وسایل ورزشی', color: '#A8D5F5' },
      { id: 'ec3', name: 'لوازم‌التحریر', color: '#F7E3A3' },
      { id: 'ec4', name: 'دفاتر اداری و نشریات', color: '#CFE6E8' },
      { id: 'ec5', name: 'تعمیر و نگهداری', color: '#F5BEDC' },
      { id: 'ec6', name: 'خرید تجهیزات', color: '#A9DFC9' },
      { id: 'ec7', name: 'کرایه', color: '#F2CBA6' },
      { id: 'ec8', name: 'بیمه‌ها', color: '#B4C7F7' },
      { id: 'ec9', name: 'سایر پرداخت‌ها', color: '#D2D2D2' },
    ],
    // اسناد نمونهٔ مالی — تا تب «امور مالی» و خلاصهٔ داشبورد از روز اول عدد واقعی نشان دهد
    receipts: [
      { id: uid(), categoryId: 'ic1', title: 'مشارکت اولیا برای تجهیز کلاس', amount: 3500000, dateKey: shift(-6), note: 'نقدی — توسط نمایندهٔ اولیا', year: YEAR },
      { id: uid(), categoryId: 'ic2', title: 'سرانهٔ دولتی — نوبت اول', amount: 12000000, dateKey: shift(-20), note: 'واریز به حساب مدرسه', year: YEAR },
      { id: uid(), categoryId: 'ic3', title: 'کمک خیّر برای کتابخانه', amount: 5000000, dateKey: shift(-12), note: 'خرید کتاب و قفسه', year: YEAR },
      { id: uid(), categoryId: 'ic1', title: 'مشارکت اولیا — ایاب و ذهاب اردو', amount: 2000000, dateKey: shift(-3), year: YEAR },
      { id: uid(), categoryId: 'ic4', title: 'فروش کاغذ باطله', amount: 850000, dateKey: shift(-9), year: YEAR },
    ],
    payments: [
      { id: uid(), categoryId: 'ec1', title: 'خرید مواد شوینده و دستمال', amount: 1250000, dateKey: shift(-7), invoiceNo: '۱۴۰۵-۱۲۳', note: 'فاکتور فروشگاه تعاونی', year: YEAR },
      { id: uid(), categoryId: 'ec2', title: 'توپ و تور والیبال', amount: 4800000, dateKey: shift(-11), invoiceNo: '۱۴۰۵-۱۴۱', year: YEAR },
      { id: uid(), categoryId: 'ec3', title: 'کاغذ، خودکار و پاک‌کن', amount: 2300000, dateKey: shift(-4), year: YEAR },
      { id: uid(), categoryId: 'ec4', title: 'دفتر و پروندهٔ اداری', amount: 960000, dateKey: shift(-15), year: YEAR },
      { id: uid(), categoryId: 'ec5', title: 'تعمیر آبخوری طبقهٔ دوم', amount: 1500000, dateKey: shift(-8), note: 'لوله‌کشی و شیر فلکه', year: YEAR },
      { id: uid(), categoryId: 'ec6', title: 'ویدئو پروژکتور کلاس ۱۰۲', amount: 7200000, dateKey: shift(-18), invoiceNo: '۱۴۰۵-۱۸۷', year: YEAR },
      { id: uid(), categoryId: 'ec8', title: 'بیمهٔ آتش‌سوزی ساختمان', amount: 2100000, dateKey: shift(-22), year: YEAR },
    ],
    calendarSettings: { mode: 'jalali', weekStart: 'saturday', showOccasions: true, persianDigits: true, alarmVibrate: true, alarmSound: true },
    classVisits: [],
    plans: [
      { id: uid(), title: 'برگزاری جلسهٔ شورای معلمان', note: 'دستورکار: بررسی نتایج آزمون‌های مستمر', priority: 'high', status: 'doing', startDate: TODAY, dueDate: TOMORROW, rating: 0 },
      { id: uid(), title: 'تهیهٔ گزارش ماهانهٔ حضور و غیاب', priority: 'medium', status: 'todo', startDate: TOMORROW, dueDate: shift(5), rating: 0 },
    ],
    checklists: [
      { id: 'cl1', name: 'بهداشت و فضا', icon: 'school-on-hand', items: [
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
    // این دو بخش در قالب اولیه نبودند و باعث می‌شد «ذخیره‌سازی ناقص» شمرده شود
    // ⇒ هر بار اجرا دادهٔ نمونه دوباره نوشته می‌شد و کار کاربر از بین می‌رفت.
    checklistDays: {},
    moduleOrder: [],
    followups: [],
    profile: { school: 'مدیر یار', manager: 'مدیر مدرسه', level: 'دوره اول متوسطه', gender: 'male', avatarId: 'male-happy', degreeLevel: 'کارشناسی ارشد', degreeField: 'مدیریت آموزشی', degreeOrientation: '', officialYears: '', managementYears: '', phone: '', personnelCode: '', dorah: 'متوسطه اول', schoolCode: '', schoolPhone: '', spaceCode: '', nationalId: '', bankAccount: '', address: '', postalCode: '', electricBill: '', waterBill: '', gasBill: '', phoneBill: '' },
  };
  // شناسنامهٔ دادهٔ نمونه — «حذف داده‌های نمونه» فقط همین‌ها را پاک می‌کند
  // تا دانش‌آموزان/محتوایی که مدیر بعداً اضافه کرده از بین نرود.
  const ids = (arr?: { id: string }[]) => (arr || []).map((x) => String(x.id));
  data.sampleIds = {
    classes: ids(data.classes),
    students: data.classes.flatMap((c) => ids(c.students)),
    teachers: ids(data.teachers),
    schedule: ids(data.schedule),
    exams: ids(data.exams),
    meetings: ids(data.meetings),
    visits: ids(data.visits),
    sessions: data.councils.flatMap((c) => ids(c.sessions)),
    events: ids(data.events),
    documents: ids(data.documents),
    links: ids(data.links),
    sms: ids(data.sms),
    plans: ids(data.plans),
    receipts: ids(data.receipts),
    payments: ids(data.payments),
    contributions: ids(data.contributions),
    finance: ids(data.finance),
    classVisits: ids(data.classVisits),
  };
  return data;
}

