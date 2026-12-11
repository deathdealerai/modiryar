import fs from 'fs';
import pako from 'pako';
const latin = (b: Uint8Array) => Buffer.from(b).toString('latin1');
function contentStreams(bytes: Uint8Array) {
  const s = latin(bytes); const out: { text: string; size: number }[] = [];
  let i = 0;
  while (true) {
    const a = s.indexOf('stream', i); if (a < 0) break;
    let start = a + 6; if (s[start] === '\r') start++; if (s[start] === '\n') start++;
    const b = s.indexOf('endstream', start); if (b < 0) break;
    const raw = bytes.subarray(start, b);
    let text = '';
    try { text = latin(pako.inflate(raw)); } catch { text = latin(raw); }
    if (text.includes('ActualText')) out.push({ text, size: text.length });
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
const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
contentStreams(bytes).forEach((s, idx) => {
  const seq = actualSeq(s.text);
  console.log(idx, 'size', s.size, 'spans', seq.length, 'first:', JSON.stringify(seq.slice(0, 15).join('')), 'last:', JSON.stringify(seq.slice(-10).join('')));
});
