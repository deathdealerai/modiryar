import fs from 'fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { buildRows, TextItem } from '../lib/pdfLayout';
import { parseStudentGrid, headerRole } from '../lib/smartParse';

async function rowsOf(file: string) {
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await (pdfjs as any).getDocument({ data, useWorkerFetch: false, isEvalSupported: false, verbosity: 0 }).promise;
  const rows: string[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc: any = await page.getTextContent();
    const items: TextItem[] = (tc.items as any[]).filter((it) => typeof it?.str === 'string').map((it) => ({ str: it.str, x: it.transform?.[4] ?? 0, y: it.transform?.[5] ?? 0, w: it.width || 0, h: Math.abs(it.height || 10) || 10 }));
    rows.push(...buildRows(items));
  }
  return rows;
}

(async () => {
  for (const f of ['/home/user/test-pdf-odd.pdf', '/home/user/test-pdf-noheader.pdf']) {
    const rows = await rowsOf(f);
    console.log('\n##', f);
    rows.forEach((r, i) => console.log(i, JSON.stringify(r), '=>', r.map((c) => headerRole(c)).join(',')));
    const res = parseStudentGrid(rows);
    console.log('roles:', res.mapping.roles.join(','), 'headerRow:', res.mapping.headerRow);
    console.log(res.students.map((s) => s.name).join(' | '));
  }
})();
