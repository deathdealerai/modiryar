import fs from 'fs';
import { extractActualTextPages } from '../lib/pdfActualText';
const bytes = new Uint8Array(fs.readFileSync('/home/user/uploads/7a.pdf'));
const pages = extractActualTextPages(bytes);
const it = pages[0].items;
console.log('count', it.length);
it.slice(0, 25).forEach((x) => console.log(JSON.stringify(x)));
