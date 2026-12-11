import fs from 'fs';
import { extractActualTextPages } from '../lib/pdfActualText';
import { buildRows } from '../lib/pdfLayout';
const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
const pages = extractActualTextPages(bytes);
const rows = [...buildRows(pages[0].items as any), ...buildRows(pages[1].items as any)];
console.log('total rows', rows.length);
rows.slice(0, 40).forEach((r, i) => console.log(i, JSON.stringify(r)));
