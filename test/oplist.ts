import fs from 'fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import 'pdfjs-dist/legacy/build/pdf.worker.js';

(async () => {
  const data = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
  const doc = await (pdfjs as any).getDocument({ data, isEvalSupported: false, disableFontFace惨: false } as any).promise
    .catch(async () => (pdfjs as any).getDocument({ data, isEvalSupported: false }).promise);
  const page = await doc.getPage(1);
  const ol = await page.getOperatorList();
  const OPS = (pdfjs as any).OPS;
  const names: Record<number, string> = {};
  for (const k of Object.keys(OPS)) names[OPS[k]] = k;
  let n = 0;
  for (let i = 0; i < ol.fnArray.length && n < 50; i++) {
    const f = ol.fnArray[i];
    const a = ol.argsArray[i];
    if (f === OPS.showText || f === OPS.beginMarkedContentProps || f === OPS.setFont) {
      console.log(i, names[f], JSON.stringify(a).slice(0, 260));
      n++;
    }
  }
})().catch((e) => console.error('ERR', e?.message || e));
