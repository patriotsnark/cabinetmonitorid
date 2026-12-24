// Text extraction. Returns [{page, text}] so every later claim can point to a page.
import mammoth from 'mammoth';
import ExcelJS from 'exceljs';
import { bad } from './db.js';

export const DOC_TYPES = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', txt: 'text/plain' };

export async function extractPages(buffer, filename) {
  const ext = filename.toLowerCase().split('.').pop();
  if (!DOC_TYPES[ext]) throw bad('unsupported_file_type');
  try {
    if (ext === 'pdf') {
      if (buffer.subarray(0, 5).toString() !== '%PDF-') throw new Error('not a pdf');
      const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const task = getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: true, verbosity: 0 });
      const pdf = await task.promise;
      const pages = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const items = (await (await pdf.getPage(n)).getTextContent()).items;
        let text = '', y = null;
        for (const it of items) {
          if (y !== null && Math.abs(it.transform[5] - y) > 2) text += '\n';
          else if (text && !text.endsWith(' ') && !text.endsWith('\n')) text += ' ';
          text += it.str; y = it.transform[5];
        }
        pages.push({ page: n, text: tidy(text) });
      }
      await task.destroy();
      return pages;
    }
    if (ext === 'docx') return paginate(tidy((await mammoth.extractRawText({ buffer })).value));
    if (ext === 'xlsx') {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buffer);
      return wb.worksheets.map((ws, i) => {
        const rows = [ws.name];
        ws.eachRow((r) => rows.push(r.values.slice(1).map((v) => (v && typeof v === 'object' ? v.result ?? v.text ?? '' : v ?? '')).join(' | ')));
        return { page: i + 1, text: tidy(rows.join('\n')) };
      });
    }
    return paginate(tidy(buffer.toString('utf8')));
  } catch (e) {
    if (e.status) throw e;
    console.error('document could not be read:', e.message);
    throw bad('unreadable_file');
  }
}
const tidy = (s) => s.replace(/\u0000/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
function paginate(text, size = 3500) {
  const pages = [];
  for (let rest = text; rest.length || !pages.length;) {
    let cut = rest.length <= size ? rest.length : rest.lastIndexOf('\n', size);
    if (cut <= 0) cut = Math.min(size, rest.length);
    pages.push({ page: pages.length + 1, text: rest.slice(0, cut).trim() });
    rest = rest.slice(cut).trimStart();
    if (!rest) break;
  }
  return pages;
}

/** 1.234,5 and 1,234.5 and 98,7 all parse. Dots with three digits are thousands in Indonesian. */
export function parseNumber(s) {
  if (typeof s === 'number') return s;
  let t = String(s ?? '').trim().replace(/[^\d.,-]/g, '');
  if (!/\d/.test(t)) return null;
  const c = t.lastIndexOf(','), d = t.lastIndexOf('.');
  if (c > -1 && d > -1) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (c > -1) t = /^-?\d{1,3}(,\d{3}){2,}$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
  else if (d > -1 && /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const squash = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[“”"'’‘`]/g, '').replace(/\s+/g, ' ').trim();
/** The page on which the quote appears word for word (ignoring case, quotes, and spacing), or null. */
export function locateQuote(pages, quote, hint) {
  const needle = squash(quote || '');
  if (needle.length < 8) return null;
  const order = [...pages].sort((a, b) => Number(b.page === hint) - Number(a.page === hint));
  return order.find((p) => squash(p.text).includes(needle))?.page ?? null;
}
export const numberInText = (n, text) => (String(text).match(/-?\d[\d.,]*\d|\d/g) || []).some((m) => { const v = parseNumber(m); return v !== null && Math.abs(v - Number(n)) < 1e-9; });
