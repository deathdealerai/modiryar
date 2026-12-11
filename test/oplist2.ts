import fs from 'fs';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import 'pdfjs-dist/legacy/build/pdf.worker.js';

(async () => {
  const data = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
  const doc = await (pdfjs as any).getDocument({ data, isEvalSupported: false }).promise;
  const page = await doc.getPage(1);
  const ol = await page.getOperatorList();
  const OPS = (pdfjs as any).OPS;
  const names: Record<number, string> = {};
  for (const k of Object.keys(OPS)) names[OPS[k]] = k;
  const hist: Record<string, number> = {};
  for (const f of ol.fnArray) hist[names[f] || String(f)] = (hist[names[f] || String(f)] || 0) + 1;
  console.log(hist);
  // first few marked content with object args
  let shown = 0;
  for (let i = 0; i < ol.fnArray.length; i++) {
    if (ol.fnArray[i] === OPS.beginMarkedContentProps) {
      const a: any = ol.argsArray[i];
      if (a && typeof a[1] === 'object' && a[1] && 'actualText' in a[1]) {
        console.log('ACTUALTEXT', JSON.stringify(a[1]).slice(0, 300));
        if (++shown > 3) break;
      }
    }
  }
  // show the object args of first 3
  for (let i = 0; i < 40; i++) {
    if (ol.fnArray[i] === OPS.beginMarkedContentProps) console.log('MC', i, typeof ol.argsArray[i][1], JSON.stringify(ol.argsArray[i][1])?.slice(0,200));
  }
})().catch((e) => console.error('ERR', e?.message || e));
