import fs from 'fs';
import pako from 'pako';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import 'pdfjs-dist/legacy/build/pdf.worker.js';

const latin = (b: Uint8Array) => Buffer.from(b).toString('latin1');
function contentStreams(bytes: Uint8Array): string[] {
  const s = latin(bytes);
  const out: string[] = [];
  let i = 0;
  while (true) {
    const a = s.indexOf('stream', i);
    if (a < 0) break;
    let start = a + 6;
    if (s[start] === '\r') start++;
    if (s[start] === '\n') start++;
    const b = s.indexOf('endstream', start);
    if (b < 0) break;
    const dictStart = Math.max(0, s.lastIndexOf('obj', a));
    const head = s.slice(dictStart, a);
    const raw = bytes.subarray(start, b);
    if (/FlateDecode/.test(head)) { try { out.push(latin(pako.inflate(raw))); } catch {} }
    else out.push(latin(raw));
    i = b + 9;
  }
  return out;
}
function actualSeq(st: string): string[] {
  const re = /\/Span\s*<<\s*\/ActualText\s*<([0-9A-Fa-f]+)>\s*>>\s*BDC/g;
  let m: RegExpExecArray | null; const chars: string[] = [];
  while ((m = re.exec(st))) {
    const hex = m[1]; const body = hex.startsWith('FEFF') ? hex.slice(4) : hex;
    let txt = ''; for (let k = 0; k + 4 <= body.length; k += 4) txt += String.fromCharCode(parseInt(body.slice(k, k + 4), 16));
    chars.push(txt);
  }
  return chars;
}

(async () => {
  const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
  const streams = contentStreams(bytes).filter((s) => s.includes('ActualText'));
  const doc = await (pdfjs as any).getDocument({ data: bytes, isEvalSupported: false }).promise;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc: any = await page.getTextContent();
    const items = (tc.items as any[]).filter((it) => typeof it?.str === 'string' && it.str !== '');
    const chars = items.map((it) => it.str);
    const act = actualSeq(streams[p - 1]);
    console.log(`page ${p}: pdfjs items=${items.length} chars=${chars.reduce((a, c) => a + c.length, 0)} actual=${act.length}`);
    const flat: string[] = [];
    for (const c of chars) for (const ch of c) flat.push(ch);
    console.log(' first 30 pdfjs:', JSON.stringify(flat.slice(0, 30).join('')));
    console.log(' first 30 actual:', JSON.stringify(act.slice(0, 30).join('')));
    const eq = flat.length === act.length;
    console.log(' length equal:', eq);
    if (eq) {
      const map = new Map<string, Map<string, number>>();
      for (let i = 0; i < flat.length; i++) {
        if (!map.has(flat[i])) map.set(flat[i], new Map());
        const mm = map.get(flat[i])!;
        mm.set(act[i], (mm.get(act[i]) || 0) + 1);
      }
      const resolved = new Map<string, string>();
      let ambiguous = 0;
      for (const [k, v] of map) {
        const sorted = [...v.entries()].sort((a, b) => b[1] - a[1]);
        resolved.set(k, sorted[0][0]);
        if (sorted.length > 1) ambiguous++;
      }
      console.log(` unique garbage chars=${map.size}, ambiguous=${ambiguous}`);
      const out = flat.map((c) => resolved.get(c) || c).join('');
      console.log(' FIXED sample:', out.slice(0, 120));
    }
  }
})().catch((e) => console.error('ERR', e?.message || e));
