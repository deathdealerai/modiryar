import fs from 'fs';
import pako from 'pako';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js';
import 'pdfjs-dist/legacy/build/pdf.worker.js';

const latin = (b: Uint8Array) => Buffer.from(b).toString('latin1');
function streamsWithActual(bytes: Uint8Array): string[] {
  const s = latin(bytes); const out: string[] = [];
  let i = 0;
  while (true) {
    const a = s.indexOf('stream', i); if (a < 0) break;
    let start = a + 6; if (s[start] === '\r') start++; if (s[start] === '\n') start++;
    const b = s.indexOf('endstream', start); if (b < 0) break;
    let text = ''; try { text = latin(pako.inflate(bytes.subarray(start, b))); } catch { text = latin(bytes.subarray(start, b)); }
    if (text.includes('ActualText')) out.push(text);
    i = b + 9;
  }
  return out;
}
function actualSeq(st: string): string[] {
  const re = /\/Span\s*<<\s*\/ActualText\s*<([0-9A-Fa-f]+)>\s*>>\s*BDC/g;
  let m: RegExpExecArray | null; const chars: string[] = [];
  while ((m = re.exec(st))) {
    const body = m[1].startsWith('FEFF') ? m[1].slice(4) : m[1];
    let txt = ''; for (let k = 0; k + 4 <= body.length; k += 4) txt += String.fromCharCode(parseInt(body.slice(k, k + 4), 16));
    chars.push(txt);
  }
  return chars;
}

(async () => {
  const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
  const st = streamsWithActual(bytes);
  const doc = await (pdfjs as any).getDocument({ data: bytes, isEvalSupported: false }).promise;
  const page = await doc.getPage(1);
  const tc: any = await page.getTextContent();
  const items = (tc.items as any[]).filter((it) => typeof it?.str === 'string');
  const seq: { ch: string; space: boolean }[] = [];
  for (const it of items) for (const ch of it.str) seq.push({ ch, space: ch.trim() === '' });
  const act = actualSeq(st[0]);
  console.log('pdfjs chars', seq.length, 'nonspace', seq.filter((s) => !s.space).length, 'actual', act.length);
  // two-pointer
  const map = new Map<string, Map<string, number>>();
  let ai = 0, mismatches = 0;
  for (const s of seq) {
    if (s.space) continue;
    const a = act[ai++];
    if (a === undefined) break;
    if (!map.has(s.ch)) map.set(s.ch, new Map());
    const mm = map.get(s.ch)!; mm.set(a, (mm.get(a) || 0) + 1);
  }
  const resolved = new Map<string, string>();
  let amb = 0;
  for (const [k, v] of map) {
    const sorted = [...v.entries()].sort((a, b) => b[1] - a[1]);
    resolved.set(k, sorted[0][0]);
    if (sorted.length > 1) { amb++; if (amb < 8) console.log(' amb', JSON.stringify(k), sorted.slice(0, 3)); }
  }
  console.log('distinct garbage', map.size, 'ambiguous', amb);
  const fixed = seq.map((s) => (s.space ? ' ' : resolved.get(s.ch) || s.ch)).join('');
  console.log('FIXED:', fixed.slice(0, 200));
  console.log('...', fixed.slice(200, 400));
})().catch((e) => console.error('ERR', e?.message || e));
