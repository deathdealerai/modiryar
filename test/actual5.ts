import fs from 'fs';
import { extractActualTextPages, hasActualText } from '../lib/pdfActualText';
import { buildRows } from '../lib/pdfLayout';
import { parseStudentGrid } from '../lib/smartParse';

const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
console.log('hasActualText:', hasActualText(bytes));
const pages = extractActualTextPages(bytes);
console.log('pages:', pages.length, pages.map((p) => p.items.length));
const rows: string[][] = [];
for (const p of pages) rows.push(...buildRows(p.items as any));
console.log('rows:', rows.length);
rows.slice(0, 8).forEach((r, i) => console.log(i, JSON.stringify(r)));
const res = parseStudentGrid(rows);
console.log('نقش‌ها:', res.mapping.roles.join(','));
console.log('هدرها:', JSON.stringify(res.mapping.headers));
console.log('دانش‌آموز:', res.students.length);
res.students.slice(0, 6).forEach((s) => console.log(' ', JSON.stringify(s)));
