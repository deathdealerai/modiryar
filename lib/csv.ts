import { Platform } from 'react-native';

export type ParsedStudent = { name: string; parentPhone?: string; nationalId?: string };

// Parse pasted CSV/Excel-copied text into students.
// Flexible: detects phone (09xxxxxxxxx) and national id (10 digits), rest joined as name.
export function parseStudents(text: string): ParsedStudent[] {
  const toEn = (s: string) => s.replace(/[\u06f0-\u06f9]/g, (d) => String('\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9'.indexOf(d))).replace(/[\u0660-\u0669]/g, (d) => String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)));
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: ParsedStudent[] = [];
  for (const line of lines) {
    const cells = line.split(/[\t,;\u060c]/).map((c) => c.trim()).filter(Boolean);
    if (cells.length === 0) continue;
    // skip header rows
    const joined = cells.join(' ');
    if (/^(\u0631\u062f\u06cc\u0641|row|#|\u0646\u0627\u0645\s*\u062e\u0627\u0646\u0648\u0627\u062f\u06af\u06cc|name)/i.test(joined) && !/09\d{8}/.test(toEn(joined))) {
      // header heuristic: contains label words and no phone
      if (cells.some((c) => /\u0646\u0627\u0645|name|\u062e\u0627\u0646\u0648\u0627\u062f\u06af\u06cc|\u06a9\u062f\s*\u0645\u0644\u06cc/i.test(c))) continue;
    }
    let phone: string | undefined;
    let nid: string | undefined;
    const nameParts: string[] = [];
    for (const c of cells) {
      const en = toEn(c).replace(/\s/g, '');
      if (/^0?9\d{9}$/.test(en) || /^09\d{8}$/.test(en)) { phone = en.startsWith('0') ? en : '0' + en; continue; }
      if (/^\d{10}$/.test(en) && !nid) { nid = en; continue; }
      if (/^\d+$/.test(en) && en.length <= 3) { continue; } // row number
      nameParts.push(c);
    }
    const name = nameParts.join(' ').trim();
    if (name) out.push({ name, parentPhone: phone, nationalId: nid });
  }
  return out;
}

// On web, open a file picker and return text content (csv/txt). Returns null if unavailable/cancelled.
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.txt,text/csv,text/plain';
    input.onchange = () => {
      const f = input.files && input.files[0];
      if (!f) { resolve(null); return; }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve(null);
      reader.readAsText(f, 'utf-8');
    };
    input.click();
  });
}

export const canPickFile = Platform.OS === 'web' && typeof document !== 'undefined';
