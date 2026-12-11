import fs from 'fs';
import pako from 'pako';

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
    if (/FlateDecode/.test(head)) {
      try {
        out.push(latin(pako.inflate(raw)));
      } catch {}
    } else out.push(latin(raw));
    i = b + 9;
  }
  return out;
}

const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
const streams = contentStreams(bytes);
console.log('streams decoded:', streams.length, 'sizes', streams.map((s) => s.length).slice(0, 6));

// actual text runs per font
for (const st of streams) {
  const re = /\/Span\s*<<\s*\/ActualText\s*<([0-9A-Fa-f]+)>\s*>>\s*BDC/g;
  let m: RegExpExecArray | null;
  const chars: string[] = [];
  while ((m = re.exec(st))) {
    const hex = m[1];
    const body = hex.startsWith('FEFF') ? hex.slice(4) : hex;
    let txt = '';
    for (let k = 0; k + 4 <= body.length; k += 4) txt += String.fromCharCode(parseInt(body.slice(k, k + 4), 16));
    chars.push(txt);
  }
  if (chars.length) {
    console.log('--- stream with', chars.length, 'ActualText spans; first 40:', JSON.stringify(chars.slice(0, 40).join('')));
    // collect font selections
    const fonts = Array.from(new Set(Array.from(st.matchAll(/\/(F\d+)\s+[\d.]+\s+Tf/g)).map((x) => x[1])));
    console.log('fonts in stream:', fonts);
  }
}
