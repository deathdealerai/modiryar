import fs from 'fs';
import { extractActualTextPages } from '../lib/pdfActualText';
import { buildRows } from '../lib/pdfLayout';
const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
const pages = extractActualTextPages(bytes);
console.log('items p1', pages[0].items.length, 'p2', pages[1].items.length);
const r1 = buildRows(pages[0].items as any);
console.log('rows p1', r1.length);
r1.slice(0, 6).forEach((r, i) => console.log(i, JSON.stringify(r)));
