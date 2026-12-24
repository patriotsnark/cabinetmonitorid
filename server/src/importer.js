// Excel and CSV import. Every row is validated first. Nothing is written unless all rows pass.
import ExcelJS from 'exceljs';
import { parse } from 'csv-parse/sync';
import { q, tx, bad } from './db.js';
import { audit } from './audit.js';
import { parseNumber } from './ingest.js';

export const SHEETS = {
  values: ['period', 'institution', 'official_slug', 'scope', 'indicator', 'baseline', 'target', 'actual', 'page', 'quote', 'source_title', 'source_publisher', 'source_url', 'source_date'],
  facts: ['official_slug', 'kind', 'title_id', 'title_en', 'organization', 'degree', 'field', 'year_start', 'year_end', 'source_title', 'source_publisher', 'source_url', 'source_date'],
  lhkpn: ['official_slug', 'report_year', 'report_date', 'report_type', 'land_buildings', 'vehicles', 'other_movable', 'securities', 'cash', 'other_assets', 'total_assets', 'liabilities', 'net_reported', 'source_title', 'source_publisher', 'source_url', 'source_date'],
  commitments: ['institution', 'official_slug', 'title_id', 'title_en', 'made_on', 'due_on', 'progress', 'source_title', 'source_publisher', 'source_url', 'source_date'],
  officials: ['full_name', 'institution', 'category', 'title_id', 'title_en', 'start_date', 'decree', 'source_title', 'source_publisher', 'source_url', 'source_date'],
};
export const slugify = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const cell = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') return cell(v.result ?? v.text ?? v.richText?.map((r) => r.text).join('') ?? '');
  return typeof v === 'string' ? v.trim() : v;
};
export async function readTables(buffer, filename, type) {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'csv') {
    if (!SHEETS[type]) throw bad('import_type_required');
    let text = buffer.toString('utf8').replace(/^\ufeff/, '');
    const first = text.split(/\r?\n/)[0];
    let rows;
    try { rows = parse(text, { delimiter: first.split(';').length > first.split(',').length ? ';' : ',', relax_column_count: true, skip_empty_lines: true, trim: true }); } catch { throw bad('unreadable_file'); }
    return { [type]: toObjects(rows) };
  }
  if (ext !== 'xlsx') throw bad('unsupported_file_type');
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buffer); } catch { throw bad('unreadable_file'); }
  const out = {};
  for (const ws of wb.worksheets) {
    const name = ws.name.trim().toLowerCase();
    const key = SHEETS[name] ? name : (wb.worksheets.length === 1 && SHEETS[type] ? type : null);
    if (!key) continue;
    const rows = [];
    ws.eachRow({ includeEmpty: false }, (r) => rows.push(Array.from({ length: ws.columnCount }, (_, i) => cell(r.getCell(i + 1).value))));
    out[key] = toObjects(rows);
  }
  if (!Object.keys(out).length) throw bad('import_no_sheet');
  return out;
}
const toObjects = ([head = [], ...rows]) => rows.map((r, i) => ({ __row: i + 2, ...Object.fromEntries(head.map((h, j) => [String(h).trim().toLowerCase(), r[j] ?? ''])) })).filter((o) => Object.entries(o).some(([k, v]) => k !== '__row' && v !== '') && !String(Object.values(o)[1]).startsWith('#'));

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (s) => DATE.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export async function runImport(tables, { ctx, dryRun, dataset = 'official' }) {
  const inst = new Map((await q('SELECT id, code FROM institutions WHERE dataset=$1', [dataset])).map((r) => [r.code, r.id]));
  const off = new Map((await q('SELECT id, slug FROM officials WHERE dataset=$1', [dataset])).map((r) => [r.slug, r.id]));
  const per = new Map((await q('SELECT id, code FROM periods WHERE dataset=$1', [dataset])).map((r) => [r.code, r.id]));
  const ind = new Map((await q('SELECT id, code FROM indicators')).map((r) => [r.code, r.id]));
  const errors = [], plan = [];
  for (const [sheet, rows] of Object.entries(tables)) {
    for (const row of rows) {
      const err = (column, code) => errors.push({ sheet, row: row.__row, column, code });
      const s = (k) => String(row[k] ?? '').trim();
      const need = (k) => { if (!s(k)) err(k, 'required'); return s(k); };
      const look = (k, map, required = true) => { const v = s(k); if (!v) { if (required) err(k, 'required'); return null; } if (!map.has(v)) { err(k, 'unknown_value'); return null; } return map.get(v); };
      const num = (k, required) => { if (s(k) === '') { if (required) err(k, 'required'); return null; } const n = parseNumber(row[k]); if (n === null) err(k, 'not_a_number'); return n; };
      const date = (k) => { const v = s(k); if (!v) return null; if (!isDate(v)) { err(k, 'bad_date'); return null; } return v; };
      const oneOf = (k, opts, dflt) => { const v = s(k) || dflt; if (!opts.includes(v)) err(k, 'unknown_value'); return v; };
      const source = { title: need('source_title'), publisher: s('source_publisher') || null, url: s('source_url') || null, date: date('source_date') };
      if (source.url && !/^https?:\/\//i.test(source.url)) err('source_url', 'bad_url');
      const p = { sheet, source };
      if (sheet === 'values') {
        const official = look('official_slug', off, false);
        const scope = oneOf('scope', ['all', 'head', 'individual'], official ? 'individual' : 'all');
        if ((scope === 'individual') !== !!official) err('scope', 'scope_mismatch');
        Object.assign(p, { period_id: look('period', per), institution_id: look('institution', inst), official_id: official, scope, indicator_id: look('indicator', ind), baseline: num('baseline'), target: num('target'), actual: num('actual', true), page: num('page'), quote: s('quote') || null });
      } else if (sheet === 'facts') {
        Object.assign(p, { official_id: look('official_slug', off), kind: oneOf('kind', ['education', 'career', 'public_position', 'political', 'business']), title_id: need('title_id'), title_en: need('title_en'), organization: s('organization') || null, degree: s('degree') || null, field: s('field') || null, year_start: s('year_start') || null, year_end: s('year_end') || null });
      } else if (sheet === 'lhkpn') {
        Object.assign(p, { official_id: look('official_slug', off), report_year: num('report_year', true), report_date: date('report_date'), report_type: s('report_type') || null, ...Object.fromEntries(['land_buildings', 'vehicles', 'other_movable', 'securities', 'cash', 'other_assets'].map((k) => [k, num(k)])), total_assets: num('total_assets'), liabilities: num('liabilities'), net_reported: num('net_reported') });
        if (p.total_assets === null && p.net_reported === null) err('total_assets', 'required');
        const parts = ['land_buildings', 'vehicles', 'other_movable', 'securities', 'cash', 'other_assets'].map((k) => p[k]);
        if (p.total_assets !== null && parts.every((x) => x !== null) && Math.abs(parts.reduce((a, b) => a + b, 0) - p.total_assets) > 1) err('total_assets', 'sum_mismatch');
      } else if (sheet === 'commitments') {
        Object.assign(p, { institution_id: look('institution', inst), official_id: look('official_slug', off, false), title_id: need('title_id'), title_en: need('title_en'), made_on: date('made_on'), due_on: date('due_on'), progress: oneOf('progress', ['not_started', 'in_progress', 'delivered', 'overdue', 'cancelled'], 'not_started') });
      } else if (sheet === 'officials') {
        const name = need('full_name'), slug = slugify(name);
        if (off.has(slug)) err('full_name', 'already_exists'); else off.set(slug, -1);
        Object.assign(p, { full_name: name, slug, institution_id: look('institution', inst), category: oneOf('category', ['coordinating', 'minister', 'deputy', 'cabinet_level']), title_id: need('title_id'), title_en: need('title_en'), start_date: date('start_date'), decree: s('decree') || null });
      }
      plan.push(p);
    }
  }
  const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
  if (errors.length || dryRun) return { ok: errors.length === 0, committed: false, counts, errors };
  await tx(async (t) => {
    const cache = new Map(), user = ctx.user.id;
    const sourceId = async (x) => {
      const key = JSON.stringify(x);
      if (!cache.has(key)) cache.set(key, (await t.one('INSERT INTO sources (title,publisher,url,kind,published_at,accessed_at,dataset) VALUES ($1,$2,$3,$4,$5,current_date,$6) RETURNING id', [x.title, x.publisher, x.url, dataset === 'sample' ? 'sample' : x.url && /\.go\.id(\/|$)/i.test(x.url) ? 'official' : 'media', x.date, dataset])).id);
      return cache.get(key);
    };
    for (const p of plan) {
      const sid = await sourceId(p.source);
      const ins = (table, o) => t.one(`INSERT INTO ${table} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')}) RETURNING id`, Object.values(o));
      const { sheet, source, ...o } = p;
      if (sheet === 'values') await ins('indicator_values', { ...o, source_id: sid, origin: 'import', created_by: user });
      if (sheet === 'facts') await ins('official_facts', { ...o, source_id: sid, created_by: user });
      if (sheet === 'lhkpn') await t.q(`INSERT INTO lhkpn (${Object.keys(o).join(',')},source_id,created_by) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')},$${Object.keys(o).length + 1},$${Object.keys(o).length + 2})
        ON CONFLICT (official_id, report_year, (coalesce(report_date, '0001-01-01'::date))) DO UPDATE SET ${Object.keys(o).filter((k) => !['official_id', 'report_year', 'report_date'].includes(k)).map((k) => `${k}=EXCLUDED.${k}`).join(',')}, source_id=EXCLUDED.source_id, status='pending', created_by=EXCLUDED.created_by, verified_by=NULL`, [...Object.values(o), sid, user]);
      if (sheet === 'commitments') await ins('commitments', { ...o, source_id: sid, created_by: user });
      if (sheet === 'officials') {
        const { full_name, slug, ...a } = o;
        const r = await ins('officials', { full_name, slug, dataset });
        await ins('appointments', { ...a, official_id: r.id, source_id: sid });
      }
    }
    await audit(t, ctx, 'import', 'import', null, null, counts);
  });
  return { ok: true, committed: true, counts, errors: [] };
}

export async function template() {
  const wb = new ExcelJS.Workbook();
  const guide = wb.addWorksheet('Panduan');
  guide.columns = [{ width: 24 }, { width: 100 }];
  const add = (a, b) => guide.addRow([a, b]);
  add('Panduan', 'Isi hanya lembar yang diperlukan. Jangan mengubah nama lembar atau baris judul. / Fill only the sheets you need. Do not rename sheets or headers.');
  add('Tanggal / Dates', 'YYYY-MM-DD');
  add('values.scope', 'all = seluruh pejabat lembaga, head = pimpinan saja, individual = satu pejabat (isi official_slug)');
  add('values.indicator', (await q('SELECT code, name_id FROM indicators ORDER BY id')).map((i) => `${i.code} ${i.name_id}`).join(', '));
  add('values.actual A1', '4 = WTP, 3 = WDP, 2 = TMP, 1 = TW');
  add('facts.kind', 'education, career, public_position, political, business');
  add('commitments.progress', 'not_started, in_progress, delivered, overdue, cancelled');
  add('officials.category', 'coordinating, minister, deputy, cabinet_level');
  add('institution', (await q("SELECT code FROM institutions WHERE dataset='official' ORDER BY id")).map((i) => i.code).join(', '));
  add('period', (await q("SELECT code FROM periods WHERE dataset='official' ORDER BY id")).map((i) => i.code).join(', '));
  guide.eachRow((r) => { r.getCell(1).font = { bold: true }; r.getCell(2).alignment = { wrapText: true, vertical: 'top' }; });
  for (const [name, cols] of Object.entries(SHEETS)) {
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = cols.map((c) => ({ header: c, width: Math.max(14, c.length + 3) }));
    ws.getRow(1).font = { bold: true };
  }
  const ref = wb.addWorksheet('official_slug');
  ref.columns = [{ header: 'official_slug (rujukan)', width: 36 }, { header: 'full_name', width: 36 }];
  for (const o of await q("SELECT slug, full_name FROM officials WHERE dataset='official' ORDER BY full_name")) ref.addRow([o.slug, o.full_name]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
