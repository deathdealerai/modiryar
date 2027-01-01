/* آزمون رگرسیون: استخراج PDF + تشخیص هوشمند ستون‌ها (Node) */
import fs from 'fs';
import { resolve } from 'node:path';
import * as XLSX from 'xlsx';
import { buildRows, TextItem } from '../lib/pdfLayout';
import { parseStudentGrid, detectSheetMeta, classKey } from '../lib/smartParse';
import { mergeImportedStudents, mergeSummary, normalizePerson } from '../lib/domain/students';
import { detectStudentsFileKind, isPdfBytes } from '../lib/fileType';
import { extractActualTextPages } from '../lib/pdfActualText';

let fail = 0;
const eq = (label: string, got: any, want: any) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) console.log('  ✅', label);
  else { fail++; console.log('  ❌', label, '\n     got :', g, '\n     want:', w); }
};

async function rowsOf(file: string): Promise<string[][]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.js');
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await (pdfjs as any).getDocument({ data, useWorkerFetch: false, isEvalSupported: false, verbosity: 0 }).promise;
  const rows: string[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc: any = await page.getTextContent();
    const items: TextItem[] = (tc.items as any[])
      .filter((it) => typeof it?.str === 'string')
      .map((it) => ({ str: it.str, x: it.transform?.[4] ?? 0, y: it.transform?.[5] ?? 0, w: it.width || 0, h: Math.abs(it.height || 10) || 10 }));
    rows.push(...buildRows(items));
  }
  return rows;
}

const pick = (s: any[]) => s.map((x) => [x.name, x.fatherName, x.nationalId, x.parentPhone, x.birthDate]);
const fixtureDir = resolve(process.env.MODIRYAR_TEST_FIXTURES_DIR ?? 'test/fixtures');
const externalFixtures = [
  'test-students.pdf',
  'test-pdf-familyfirst.pdf',
  'test-pdf-noheader.pdf',
  'test-pdf-odd.pdf',
  'test-students.xlsx',
];

(async () => {
  const missingFixtures = externalFixtures.filter((file) => !fs.existsSync(resolve(fixtureDir, file)));
  if (missingFixtures.length > 0) {
    console.log(`⏭️ آزمون‌های PDF/XLSX اختیاری رد شدند؛ این fixtureها در ${fixtureDir} موجود نیستند: ${missingFixtures.join(', ')}`);
  } else {
    console.log('\n— PDF ۱: نام و نام خانوادگی یکجا');
    const r1 = parseStudentGrid(await rowsOf(resolve(fixtureDir, 'test-students.pdf')));
    eq('سه دانش‌آموز با همهٔ فیلدها', pick(r1.students), [
      ['علی رضایی', 'حسن', '0012345678', '09121234567', '1390-02-15'],
      ['محمد احمدی', 'محمود', '0012345679', '09121234568', '1390-05-03'],
      ['زهرا کریمی', 'رضا', '0012345680', '09121234569', '1390-11-20'],
    ]);

    console.log('\n— PDF ۲: نام خانوادگی ستون اول');
    const rows2 = await rowsOf(resolve(fixtureDir, 'test-pdf-familyfirst.pdf'));
    const r2 = parseStudentGrid(rows2);
    eq('ترتیب نام درست شد (نام + خانوادگی)', r2.students.map((s) => s.name), ['علی رضایی', 'محمد احمدی', 'زهرا کریمی']);
    eq('تلفن با +98 و فاصله', r2.students.map((s) => s.parentPhone), ['09121234567', '09121234568', '09121234569']);
    eq('تاریخ‌های 1390/5/3 و فارسی', r2.students.map((s) => s.birthDate), ['1390-02-15', '1390-05-03', '1390-11-20']);
    const r2b = parseStudentGrid(rows2, { familyFirst: true });
    eq('کلید «خانوادگی + نام»', r2b.students.map((s) => s.name), ['رضایی علی', 'احمدی محمد', 'کریمی زهرا']);

    console.log('\n— PDF ۳: بدون سرستون');
    const r3 = parseStudentGrid(await rowsOf(resolve(fixtureDir, 'test-pdf-noheader.pdf')));
    eq('حدس از داده‌ها', pick(r3.students), [
      ['محمدجواد فرهادی', 'اکبر', '0023456781', '09130000011', '1391-03-07'],
      ['علیرضا قاسمی', 'ناصر', '0023456782', '09130000012', '1391-09-12'],
      ['دانیال حیدری', 'کریم', '0023456783', '09130000013', '1391-12-01'],
    ]);

    console.log('\n— PDF ۴: سرستون غیرمعمول + اعداد فارسی + سطر جمع');
    const r4 = parseStudentGrid(await rowsOf(resolve(fixtureDir, 'test-pdf-odd.pdf')));
    eq('شهرت/اسم کوچک/شناسه ملی', pick(r4.students), [
      ['سید طاها موسوی', 'جواد', '0034567891', '09121112233', '1390-01-05'],
      ['سام نجفی', 'بهرام', '0034567892', '09121112244', '1390-07-22'],
      ['کیان اسدی', 'مسعود', '0034567893', '09121112255', '1390-10-10'],
    ]);

    console.log('\n— اکسل (test-students.xlsx)');
    const wb = XLSX.read(new Uint8Array(fs.readFileSync(resolve(fixtureDir, 'test-students.xlsx'))), { type: 'array', raw: false });
    const grid: string[][] = [];
    for (const name of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[name], { header: 1, blankrows: false, defval: '' });
      for (const r of rows) grid.push((r || []).map((c: any) => String(c ?? '')));
    }
    const rx = parseStudentGrid(grid);
    eq('همان نتیجه با اکسل', rx.students.map((s) => s.name), ['علی رضایی', 'محمد احمدی', 'زهرا کریمی', 'امیر حسینی']);
    eq('نام پدر/کد ملی از اکسل', rx.students.map((s) => s.fatherName), ['حسن', 'محمود', 'رضا', 'جواد']);
  }

  console.log('\n— CSV خانوادگی‌اول (بدون سرستون)');
  const csvRows = [['1', 'حسینی', 'امیر علی', 'قاسم', '1122334455', '09351112233', '1392/03/08']];
  const rc = parseStudentGrid(csvRows);
  eq('حدس ستون‌ها از داده (خانوادگی اول)', pick(rc.students), [['امیر علی حسینی', 'قاسم', '1122334455', '09351112233', '1392-03-08']]);

  // ---- PDF واقعی: فونت subset با ToUnicode خراب (متن درست فقط در ActualText) ----
  console.log('\n— PDF واقعی (ActualText)');
  {
    const { extractPdfRows } = await import('../lib/pdfx.web');
    const bytes = new Uint8Array(fs.readFileSync(new URL('./fixtures/real-7a.pdf', import.meta.url)));
    const rows = await extractPdfRows(bytes);
    const flat = rows.map((r) => r.join(' ')).join(' | ');
    eq('متن فارسی سالم خوانده شد', flat.includes('وزارت آموزش و پرورش') && flat.includes('ملاحظات'), true);
    const r = parseStudentGrid(rows);
    eq('۲۲ دانش‌آموز', r.students.length, 22);
    eq('نام خانوادگی‑اول درست شد', r.students[0]?.name, 'محمد احمدی دوقزلو');
    eq('نام پدر', r.students[0]?.fatherName, 'هومان');
    eq('پانویس حذف شد', r.students.some((x) => /امضا|تاریخ|خوب|ندارد/.test(x.name)), false);
  }

  // ---- ۶ سند واقعی «برگ نمرات توصیفی» (دفتر آمار / کاربرگ دبیر) ----
  console.log('\n— ۶ سند واقعی: دانش‌آموز، نام پدر، کد دانش‌آموزی و کلاس');
  {
    const { extractPdfRows } = await import('../lib/pdfx.web');
    const docs: { file: string; count: number; cls: string; grade: string; first: [string, string] }[] = [
      { file: 'real-7a.pdf', count: 22, cls: 'هفتم یک', grade: 'هفتم', first: ['محمد احمدی دوقزلو', 'هومان'] },
      { file: 'real-7b.pdf', count: 25, cls: 'هفتم دو', grade: 'هفتم', first: ['محمدامین اسدی', 'حسین'] },
      { file: 'real-8a.pdf', count: 31, cls: 'هشتم یک', grade: 'هشتم', first: ['فرداد آرام بن', 'فرشاد'] },
      { file: 'real-8b.pdf', count: 32, cls: 'هشتم دو', grade: 'هشتم', first: ['علی قیالو ایلیا باقری', 'سیادار'] },
      { file: 'real-9a.pdf', count: 27, cls: 'نهم ۱', grade: 'نهم', first: ['رضا اسعدی', 'نادر'] },
      { file: 'real-9b.pdf', count: 27, cls: 'نهم دو', grade: 'نهم', first: ['علی رضا اسعدی', 'منصور'] },
    ];
    let total = 0;
    for (const d of docs) {
      const bytes = new Uint8Array(fs.readFileSync(new URL(`./fixtures/${d.file}`, import.meta.url)));
      const rows = await extractPdfRows(bytes);
      const r = parseStudentGrid(rows);
      total += r.students.length;
      eq(`${d.file}: ${d.count} دانش‌آموز`, r.students.length, d.count);
      eq(`${d.file}: کلاس از سرصفحه`, r.sheet?.className, d.cls);
      eq(`${d.file}: پایه از سرصفحه`, r.sheet?.grade, d.grade);
      eq(`${d.file}: مدرسه`, r.sheet?.school, 'دکترعلی شریعتی');
      eq(`${d.file}: نام/نام پدر ردیف اول`, [r.students[0]?.name, r.students[0]?.fatherName], d.first);
      eq(`${d.file}: همه نام پدر دارند`, r.students.every((x) => !!x.fatherName), true);
      eq(`${d.file}: همه کد دانش‌آموزی دارند`, r.students.every((x) => /^\d{6,}$/.test(x.nationalId || '')), true);
      eq(`${d.file}: کلاس روی هر ردیف`, r.students.every((x) => x.className === d.cls), true);
      eq(`${d.file}: نام خالی/ناخوانا نیست`, r.students.every((x) => /^[\u0600-\u06FF\s\u200c]+$/.test(x.name) && x.name.length >= 4), true);
      eq(`${d.file}: کد تکراری در سند نیست`, new Set(r.students.map((x) => x.nationalId)).size, r.students.length);
    }
    eq('جمع شش سند = ۱۶۴ دانش‌آموز', total, 164);
  }

  // ---- ترتیب لیگاتورها (باگ واقعی: «شیروان» → «شیرونا» و «غلام» → «غالم») ----
  console.log('\n— ترتیب لیگاتور در متن بصری');
  {
    const { reverseLogical } = await import('../lib/pdfLayout');
    const norm = (v: string) => v.replace(/[\u064A\u0649]/g, 'ی').replace(/\u0643/g, 'ک');
    // گروه چندنویسه‌ای در ترتیب بصری: محتوا هم باید معکوس شود
    eq('شیروان', norm(reverseLogical('\u0001نا\u0002وریش')), 'شیروان');
    eq('فریدون', norm(reverseLogical('\u0001نو\u0002دیرف')), 'فریدون');
    // ولی «لا» در همین اسناد منطقی ذخیره شده است (visual: م + [لا] + غ)
    eq('غلام', norm(reverseLogical('م\u0001لا\u0002غ')), 'غلام');
    eq('ملاحظات', norm(reverseLogical('تاظح\u0001لا\u0002م')), 'ملاحظات');
  }

  // ---- ترمیم گلیف‌های خراب (ToUnicode جعلی) ----
  console.log('\n— ترمیم گلیف خراب وقتی ActualText نیست');
  {
    const { pageHasBrokenGlyphs, repairItems, GLYPH_MAP_SIZE } = await import('../lib/persianGlyphRepair');
    eq('جدول نگاشت کامل است', GLYPH_MAP_SIZE >= 55, true);
    eq('متن سالم خراب تشخیص داده نمی‌شود', pageHasBrokenGlyphs(['ملاحظات', 'نام پدر']), false);
    // کدهای واقعی همین کاربرگ‌ها: FE31=ض، FE3D=غ، FE4D=گ
    const junk = ['\uFE31\uFE3D\uFE4D', '\uFE31', '\uFE3D', '\uFE4D'];
    eq('متن خراب تشخیص داده می‌شود', pageHasBrokenGlyphs(junk), true);
    const fixed = repairItems(junk.map((str) => ({ str, x: 0, y: 0 }))).map((i) => i.str).join('');
    eq('هیچ گلیف خرابی نمانده', /[\uFE00-\uFE6F]/.test(fixed), false);
    eq('حرف‌های کلیدی بازیابی شد (ض/غ/گ)', fixed, 'ضغگضغگ');
    // مسیر جایگزین: بدون ActualText (فقط pdf.js) هم نام‌ها باید خوانا شوند
    const { extractPdfRows } = await import('../lib/pdfx.web');
    const bytes = new Uint8Array(fs.readFileSync(new URL('./fixtures/real-7a.pdf', import.meta.url)));
    const rows = await extractPdfRows(bytes);
    const flat = rows.map((r) => r.join(' ')).join(' ');
    eq('نام‌های سند واقعی: رضا', flat.includes('رضا'), true);
    eq('نام‌های سند واقعی: اصغر', flat.includes('اصغر'), true);
  }

  // ---- موارد دشوار در شش سند (نام پدرهای لیگاتوری) ----
  console.log('\n— موارد دشوار: لیگاتور «ون/ان/لا» در نام پدر');
  {
    const { extractPdfRows } = await import('../lib/pdfx.web');
    const read = async (f: string) => {
      const bytes = new Uint8Array(fs.readFileSync(new URL(`./fixtures/${f}`, import.meta.url)));
      return parseStudentGrid(await extractPdfRows(bytes)).students;
    };
    const a8 = await read('real-8a.pdf');
    eq('8a: شیروان (نه شیرونا)', a8.some((x) => x.fatherName === 'شیروان'), true);
    eq('8a: فریدون (نه فریدنو)', a8.some((x) => x.fatherName === 'فریدون'), true);
    const b8 = await read('real-8b.pdf');
    eq('8b: غلام (نه غالم)', b8.some((x) => x.fatherName === 'غلام'), true);
    const a7 = await read('real-7a.pdf');
    eq('7a: نام پدر ردیف ۳', a7[2]?.fatherName, 'کمال');
    eq('7a: نام کامل ردیف ۲۲', a7[21]?.name, 'اهورا یگانه فر');
  }

  // ---- قواعد ورود: تکرار، نام پدر، به‌روزرسانی ----
  console.log('\n— قواعد ورود سند (تکراری/نام پدر/به‌روزرسانی)');
  {
    let seq = 0;
    const newId = () => `s${++seq}`;
    const row = (name: string, fatherName?: string, extra: any = {}) => ({ name, fatherName, ...extra });

    // الف) همان سند دوبار ⇒ دانش‌آموز تکراری ساخته نمی‌شود
    seq = 0;
    const first = mergeImportedStudents([], [row('رضا اسعدی', 'نادر', { nationalId: '2400439737' }), row('مهدیار اکبری', 'عباس', { nationalId: '2400450706' })], newId);
    eq('بار اول: دو دانش‌آموز تازه', [first.added.length, first.updates.length], [2, 0]);
    const again = mergeImportedStudents(first.added, [row('رضا اسعدی', 'نادر', { nationalId: '2400439737' }), row('مهدیار اکبری', 'عباس', { nationalId: '2400450706' })], newId);
    eq('بار دوم: هیچ تازه‌ای', [again.added.length, again.updates.length, again.unchanged], [0, 0, 2]);
    eq('پیام بار دوم', mergeSummary(again), '۲ دانش‌آموز بدون تغییر ماند');

    // ب) نام یکسان، نام پدر متفاوت ⇒ دو دانش‌آموز مجزا
    seq = 0;
    const diffFather = mergeImportedStudents(first.added, [row('رضا اسعدی', 'منصور', { nationalId: '2400446687' })], newId);
    eq('نام پدر متفاوت = دانش‌آموز تازه', diffFather.added.length, 1);
    eq('نام پدر در دانش‌آموز تازه', (diffFather.added[0] as any).fatherName, 'منصور');

    // ج) نام و نام پدر یکسان، مشخصات دیگر متفاوت ⇒ به‌روزرسانی (بدون تغییر نام پدر/کد)
    seq = 0;
    const existing = [{ id: 'a1', name: 'رضا اسعدی', fatherName: 'نادر', nationalId: '2400439737', parentPhone: '', birthDate: '' }];
    const upd = mergeImportedStudents(existing, [{ name: 'رضا اسعدی', fatherName: 'نادر', parentPhone: '09171234567', birthDate: '1392-03-08', nationalId: '9999999999' }], newId);
    eq('به‌روزرسانی: نه افزودنی', upd.added.length, 0);
    eq('به‌روزرسانی: یک نفر', upd.updates.length, 1);
    eq('فیلدهای به‌روزشده', upd.updates[0].fields.sort(), ['birthDate', 'parentPhone']);
    eq('نام پدر تغییر نکرد', (upd.updates[0].patch as any).fatherName, undefined);
    eq('کد دانش‌آموزی تغییر نکرد', (upd.updates[0].patch as any).nationalId, undefined);
    eq('پیام به‌روزرسانی', mergeSummary(upd), '۱ دانش‌آموز به‌روز شد');
    eq('وضعیت ردیف', upd.statuses, ['updated']);

    // د) نام پدر یکی خالی ⇒ همان نفر است ولی نام پدرش از فایل پر نمی‌شود
    seq = 0;
    const noFather = [{ id: 'b1', name: 'زهرا کریمی', fatherName: '' as any, nationalId: '' }];
    const fill = mergeImportedStudents(noFather, [row('زهرا کریمی', 'رضا')], newId);
    eq('نام پدر خالی: نفر تازه ساخته نشد', fill.added.length, 0);
    eq('نام پدر هرگز از فایل نوشته نمی‌شود', fill.updates.length, 0);

    // ه) کد دانش‌آموزی یکسان با نام متفاوت ⇒ همان نفر
    seq = 0;
    const byCode = mergeImportedStudents([{ id: 'c1', name: 'علی رضایی', nationalId: '2400111222', fatherName: '' }], [{ name: 'علی رضایی', nationalId: '2400111222', parentPhone: '09120000000' }], newId);
    eq('تطبیق با کد دانش‌آموزی', [byCode.added.length, byCode.updates.length], [0, 1]);

    // و) نام کلاس: «نهم ۱» و «نهم یک» یکی هستند
    eq('کلاس نهم ۱ = نهم یک', classKey('نهم ۱') === classKey('نهم یک'), true);
    eq('کلاس هشتم دو ≠ هشتم یک', classKey('هشتم دو') === classKey('هشتم یک'), false);
    eq('نویسه‌های عربی/فارسی یکسان', normalizePerson('علي  رضائي') === normalizePerson('علی رضایی'), true);

    // ز) سرصفحهٔ سند از شبکهٔ متنی (CSV/اکسل)
    eq('کلاس از ردیف سرصفحه', detectSheetMeta([['کلاس:', 'هشتم دو'], ['پایه:', 'هشتم']]).className, 'هشتم دو');
    eq('کلاس در یک سلول', detectSheetMeta([['کلاس: هفتم یک']]).className, 'هفتم یک');
    eq('سند بدون سرصفحه', detectSheetMeta([['نام', 'نام پدر']]), {});
  }

  // ---- ۱٫۳٫۱۰: تشخیص نوع فایل از بایت‌ها و مقاوم‌سازی خواندن ----
  {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    eq('PDF از محتوا، با نام خالی', detectStudentsFileKind('', '', pdfBytes), 'pdf');
    eq('PDF از محتوا، با MIME نادرست', detectStudentsFileKind('document', 'application/octet-stream', pdfBytes), 'pdf');
    eq('xlsx از امضای zip', detectStudentsFileKind('a.xlsx', '', new Uint8Array([0x50, 0x4b, 0x03, 0x04])), 'xlsx');
    eq('xls از امضای ole', detectStudentsFileKind('a.xls', '', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])), 'xls');
    eq('csv از پسوند', detectStudentsFileKind('a.csv', '', null), 'text');
    eq('فایل ناشناخته', detectStudentsFileKind('a.bin', '', new Uint8Array([1, 2, 3, 4])), 'unknown');
    eq('امضای %PDF در میانهٔ سرآیند', isPdfBytes(new Uint8Array(100).fill(0x20).map((v, i) => (i === 60 ? 0x25 : i === 61 ? 0x50 : i === 62 ? 0x44 : i === 63 ? 0x46 : v))), true);

    // همهٔ اسناد واقعی باید فقط با خوانندهٔ داخلی (بدون pdf.js) هم کامل خوانده شوند
    const realPdfs = fs.existsSync(resolve(fixtureDir))
      ? fs.readdirSync(resolve(fixtureDir)).filter((f) => /^real-.*\.pdf$/i.test(f)).map((f) => resolve(fixtureDir, f))
      : [];
    const extra = process.env.MODIRYAR_EXTRA_PDF ? [process.env.MODIRYAR_EXTRA_PDF] : [];
    for (const file of [...realPdfs, ...extra]) {
      const bytes = new Uint8Array(fs.readFileSync(file));
      const pages = extractActualTextPages(bytes);
      const rows: string[][] = [];
      for (const pg of pages) rows.push(...buildRows(pg.items as TextItem[]));
      const parsed = parseStudentGrid(rows, detectSheetMeta(rows));
      eq(`خوانندهٔ داخلی، سند ${file.split('/').pop()}`, parsed.students.length > 0, true);
    }
  }

  console.log(fail === 0 ? '\n🎉 همهٔ آزمون‌ها موفق' : `\n❌ ${fail} آزمون ناموفق`);
  process.exit(fail === 0 ? 0 : 1);
})();
