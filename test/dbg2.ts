import fs from 'fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import { buildRows, TextItem } from '../lib/pdfLayout';
(async () => {
  const data = new Uint8Array(fs.readFileSync('/home/user/test-pdf-familyfirst.pdf'));
  const doc = await (pdfjs as any).getDocument({ data, useWorkerFetch: false, isEvalSupported: false, verbosity: 0 }).promise;
  const page = await doc.getPage(1);
  const tc: any = await page.getTextContent();
  const items = (tc.items as any[]).filter((it) => typeof it?.str === 'string');
  // آیتم‌های خط سوم داده (y نزدیک شمارهٔ ۳)
  const rows = buildRows(items.map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0, h: Math.abs(it.height || 10) })));
  console.log(rows.slice(0, 6));
  // آیتم‌های خام مربوط به 0912
  items.forEach((it) => { if (/4569|0912|123/.test(it.str)) console.log(JSON.stringify(it.str), 'x=', it.transform[4].toFixed(1), 'y=', it.transform[5].toFixed(1), 'w=', it.width.toFixed(1)); });
})();
