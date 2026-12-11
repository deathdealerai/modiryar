import fs from 'fs';
import { extractPdfRows } from '../lib/pdfx.web';
import { parseStudentGrid } from '../lib/smartParse';

(async () => {
  const file = process.argv[2] || '/home/user/uploads/7a.pdf';
  const data = new Uint8Array(fs.readFileSync(file));
  const rows: string[][] = await extractPdfRows(data as any);
  console.log('تعداد ردیف:', rows.length);
  rows.slice(0, 6).forEach((r, i) => console.log(i, JSON.stringify(r)));
  console.log('...');
  rows.slice(-3).forEach((r, i) => console.log('end' + i, JSON.stringify(r)));
  const res = parseStudentGrid(rows);
  console.log('\nنقش‌ها:', res.mapping.roles.join(','));
  console.log('هدرها:', JSON.stringify(res.mapping.headers));
  console.log('تعداد دانش‌آموز:', res.students.length);
  res.students.slice(0, 5).forEach((s) => console.log(JSON.stringify(s)));
  console.log('هشدارها:', res.warnings);
})().catch((e) => { console.error('ERR', e); process.exit(1); });
