import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { config } from './config.js';
import { one, q } from './db.js';
import { fmt } from './explain.js';
import { BANDS, INSUFFICIENT } from './scoring.js';
import { setting, officialDetail, listOfficials, overview, frame, provisional } from './cabinet.js';

const font = (f) => fs.readFileSync(path.join(config.root, 'assets/fonts', f));
const FONTS = { serif: font('source-serif-4-600.woff'), sans: font('ibm-plex-sans-400.woff'), bold: font('ibm-plex-sans-600.woff') };
const BRAND = await sharp(path.join(config.i18nDir, '../brand/icpm-logo-dark.svg'), { density: 300 }).resize({ height: 288 }).png().toBuffer();
const dict = Object.fromEntries(['id', 'en'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(config.i18nDir, `${l}.json`), 'utf8'))]));
export const t = (l, key, p = {}) => (dict[l][key] ?? key).replace(/\{(\w+)\}/g, (_, k) => p[k] ?? '');
export const C = { outstanding: '#07873A', strong: '#7DC242', satisfactory: '#F7CB15', below: '#F5821F', poor: '#D7141A', insufficient: '#A6ACB5' };
const label = (code, l) => (BANDS.find((b) => b.code === code) ?? INSUFFICIENT)[l];
const date = (d, l) => (d ? new Date(d).toLocaleDateString(l === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) : t(l, 'common.unknown'));

async function asset(id, size) {
  if (!id) return null;
  const a = await one('SELECT data FROM assets WHERE id=$1', [id]);
  return a ? sharp(a.data, { density: 200 }).resize({ ...size, fit: 'inside', withoutEnlargement: false }).png().toBuffer() : null;
}

async function open(l, title, sample) {
  const logo = await asset(await setting('logo_asset_id', null), { height: 160, width: 600 });
  const doc = new PDFDocument({ size: 'A4', margins: { top: 96, bottom: 64, left: 54, right: 54 }, bufferPages: true, info: { Title: title, Author: 'ICPM' }, lang: l });
  for (const [k, v] of Object.entries(FONTS)) doc.registerFont(k, v);
  const chunks = []; doc.on('data', (c) => chunks.push(c));
  const done = new Promise((r) => doc.on('end', () => r(Buffer.concat(chunks))));
  const head = () => {
    doc.rect(0, 0, 595.28, 74).fill('#174A9C'); doc.rect(0, 74, 595.28, 4).fill('#C8102E');
    const y = 30;
    if (logo) { doc.rect(54, 16, 128, 42).fill('#fff'); doc.image(logo, 60, 20, { fit: [116, 34], align: 'center', valign: 'center' }); }
    else doc.image(BRAND, 54, 19, { height: 36 });
    doc.font('bold').fontSize(9.5).fillColor('#fff').text('Indonesia Cabinet Performance Monitor', 200, y, { width: 341, align: 'right', lineBreak: false });
    doc.font('sans').fontSize(7.5).fillColor(sample ? '#F2B705' : '#D5E1F6').text(sample ? `${t(l, 'sample.banner')} ${t(l, 'sample.note')}` : t(l, 'report.independent'), 200, y + 13, { width: 341, align: 'right', lineBreak: false });
    doc.x = 54; doc.y = 96;
  };
  doc.on('pageAdded', head); head();
  const finish = () => {
    const r = doc.bufferedPageRange();
    for (let i = 0; i < r.count; i++) {
      doc.switchToPage(i); doc.page.margins.bottom = 0;
      doc.font('sans').fontSize(7.5).fillColor('#5A616B').text(`${t(l, 'report.generated')} ${date(new Date(), l)}`, 54, 800, { lineBreak: false });
      doc.text(`${i + 1} / ${r.count}`, 441, 800, { width: 100, align: 'right', lineBreak: false });
    }
    doc.end(); return done;
  };
  const room = (h) => { if (doc.y + h > 770) doc.addPage(); };
  const h2 = (s) => { room(56); doc.moveDown(0.9); doc.font('serif').fontSize(13).fillColor('#174A9C').text(s, 54); doc.moveDown(0.35); };
  const p = (s, o = {}) => { const set = () => doc.font(o.font ?? 'sans').fontSize(o.size ?? 9.5); set(); room(Math.min(200, doc.heightOfString(s, { width: 487, lineGap: 2.5 }))); set().fillColor(o.color ?? '#222').text(s, 54, undefined, { width: 487, lineGap: 2.5, ...o }); };
  const row = (input, widths, o = {}) => {
    const cells = input.map((c) => (typeof c === 'object' && c ? c : { text: c }));
    doc.font(o.head ? 'bold' : 'sans').fontSize(o.size ?? 8.5);
    const h = Math.max(...cells.map((c, i) => doc.heightOfString(String(c.text ?? c), { width: widths[i] - 8 }))) + 7;
    room(h); const y = doc.y; let x = 54;
    if (o.head) doc.rect(49, y, 497, h).fill('#E4ECF9');
    cells.forEach((c, i) => {
      doc.font(o.head || c.bold ? 'bold' : 'sans').fontSize(o.size ?? 8.5).fillColor(c.color ?? '#222').text(String(c.text ?? c), x, y + 3, { width: widths[i] - 8, align: c.align ?? 'left', ...(c.link ? { link: c.link } : {}) });
      x += widths[i];
    });
    doc.moveTo(54, y + h).lineTo(541, y + h).lineWidth(o.head ? 0.8 : 0.3).stroke(o.head ? '#111' : '#C9CDD3');
    doc.x = 54; doc.y = y + h;
  };
  return { doc, finish, h2, p, row, room };
}
const num = (s) => ({ text: s, align: 'right' });

export async function officialPdf(slug, l, periodCode) {
  const d = await officialDetail(slug, periodCode), a = d.assessment, sample = d.dataset === 'sample';
  const { doc, finish, h2, p, row, room } = await open(l, `${d.full_name} | ICPM`, sample);
  const cur = d.appointments.filter((x) => !x.end_date);
  const top = doc.y;
  const pic = d.photo ? await one('SELECT data FROM assets WHERE id=$1', [Number(d.photo.url.split('/').pop())]) : null;
  const em = cur.find((c) => c.emblem)?.emblem, mark = em ? await asset(Number(em.url.split('/').pop()), { height: 200, width: 320 }) : null;
  if (pic) doc.image(await sharp(pic.data).jpeg({ quality: 90 }).toBuffer(), 54, top, { fit: [84, 105] });
  else { const tone = { coordinating: '#C8102E', minister: '#174A9C', deputy: '#F2B705', cabinet_level: '#23272E' }[(cur[0] ?? d.appointments[0])?.category] ?? '#23272E'; doc.rect(54, top, 84, 105).fill(tone); if (mark) { doc.rect(62, top + 20, 68, 65).fill('#fff'); doc.image(mark, 66, top + 24, { fit: [60, 57], align: 'center', valign: 'center' }); } else if (sample) doc.font('sans').fontSize(7).fillColor(tone === '#F2B705' ? '#111' : '#fff').text(t(l, 'photo.fictional'), 58, top + 44, { width: 76, align: 'center' }); }
  if (mark && pic) doc.image(mark, 471, top, { fit: [70, 52], align: 'right' });
  doc.font('serif').fontSize(20).fillColor('#111').text(d.full_name, 154, top, { width: mark && pic ? 305 : 387 });
  for (const c of (cur.length ? cur : d.appointments.slice(0, 1))) doc.font('sans').fontSize(9.5).fillColor('#222').text(`${c[`title_${l}`]}. ${t(l, 'profile.since')} ${date(c.start_date, l)}`, 154, undefined, { width: mark && pic ? 305 : 387 });
  doc.moveDown(0.6);
  doc.font('bold').fontSize(22).fillColor('#111').text(a.overall === null ? '\u2013' : fmt(a.overall, l), 154, undefined, { continued: false });
  doc.rect(154, doc.y + 3, 8, 8).fill(C[a.classification]);
  doc.font('bold').fontSize(10).fillColor('#111').text(`${label(a.classification, l)}`, 167, doc.y, { width: 370 });
  doc.font('sans').fontSize(8.5).fillColor('#444').text(`${d.period[`name_${l}`]}. ${t(l, 'score.completeness')}: ${fmt(a.completeness, l)}%`, 154);
  doc.y = Math.max(doc.y, top + 112); doc.x = 54;
  h2(t(l, 'profile.explanation'));
  p(a.explanation ? a.explanation[l] : a.reasons.map((r) => t(l, `reason.${r.code}`, { days: r.days, required: r.required, criterion: r.criterion ? t(l, `criterion.${r.criterion}`) : '', coverage: r.coverage !== undefined ? fmt(r.coverage, l, 0) : '' })).join(' '));
  if (a.scheme === 'proxy' && d.history.length > 1) {
    h2(t(l, 'profile.history')); const hw = [120, 120, 247];
    row([t(l, 'common.period'), num(t(l, 'table.score')), t(l, 'table.class')], hw, { head: true });
    for (const x of d.history) row([x[`name_${l}`], num(x.overall === null ? '\u2013' : fmt(x.overall, l)), label(x.classification, l)], hw);
    if (d.period[`note_${l}`]) { doc.moveDown(0.3); p(d.period[`note_${l}`], { size: 8.5, color: '#5A616B' }); }
  }
  h2(t(l, a.scheme === 'proxy' ? 'profile.criteria_proxy' : 'profile.criteria'));
  const w = [247, 60, 90, 90];
  row([t(l, 'table.criterion'), num(t(l, 'table.weight')), num(t(l, 'table.coverage')), num(t(l, 'table.score'))], w, { head: true });
  for (const c of a.criteria) row([c[`name_${l}`], num(`${c.weight}%`), num(`${fmt(c.coverage, l, 0)}%`), num(c.score === null ? t(l, 'common.no_data') : fmt(c.score, l))], w);
  h2(t(l, 'profile.dimensions'));
  p(t(l, 'profile.dimensions_note'), { size: 8.5, color: '#5A616B' }); doc.moveDown(0.3);
  row([t(l, 'table.dimension'), num(t(l, 'table.coverage')), num(t(l, 'table.score'))], [307, 90, 90], { head: true });
  for (const [k, v] of Object.entries(a.dimensions)) row([t(l, `dimension.${k}`), num(`${fmt(v.coverage, l, 0)}%`), num(v.score === null ? t(l, 'common.no_data') : fmt(v.score, l))], [307, 90, 90]);
  h2(t(l, 'profile.evidence'));
  const ew = [150, 55, 55, 45, 182], ev = a.criteria.flatMap((c) => c.indicators).filter((i) => i.evidence);
  if (!ev.length) p(t(l, 'profile.no_evidence'));
  else {
    room(60); row([t(l, 'table.indicator'), num(t(l, 'table.target')), num(t(l, 'table.actual')), num(t(l, 'table.score')), t(l, 'table.source')], ew, { head: true });
    for (const i of ev) {
      const e = i.evidence, lev = i.method === 'scale' ? i.params.levels.find((x) => x.value === e.actual)?.[l] : null;
      row([i[`name_${l}`], num(e.target === null ? '\u2013' : fmt(e.target, l, 1)), num(lev ?? fmt(e.actual, l, 1)), num(fmt(i.score, l, 1)), { text: `${e.source.title}${e.data_year ? `. ${t(l, 'profile.year_of', { y: e.data_year })}` : ''}${e.page ? `, ${t(l, 'common.page')} ${e.page}` : ''}`, link: e.source.url ?? undefined }], ew, { size: 7.5 });
    }
  }
  if (d.notes.length) { h2(t(l, 'profile.notes')); p(t(l, 'profile.notes_lead'), { size: 8.5, color: '#5A616B' }); doc.moveDown(0.3); for (const x of d.notes) p(`${x[`text_${l}`]} (${x.source.title}, ${x.source.publisher})`); }
  for (const [k, xs] of [['profile.achievements', d.achievements], ['profile.weaknesses', d.weaknesses]]) if (xs.length) { h2(t(l, xs[0].computed ? (k === 'profile.achievements' ? 'profile.strengths' : 'profile.gaps') : k)); for (const x of xs) p(`${x[`text_${l}`]} (${x.source.title})`); }
  if (d.commitments.length) { h2(t(l, 'profile.commitments')); row([t(l, 'table.commitment'), t(l, 'table.due'), t(l, 'table.status')], [287, 100, 100], { head: true }); for (const c of d.commitments) row([c[`title_${l}`], c.due_on ? date(c.due_on, l) : '\u2013', t(l, `progress.${c.progress}`)], [287, 100, 100]); }
  h2(t(l, 'profile.descriptive'));
  p(t(l, 'profile.not_scored'), { size: 8.5, color: '#5A616B' }); doc.moveDown(0.4);
  const cite = (x) => (x.source ? `. ${t(l, 'table.source')}: ${x.source.title}${x.source.publisher ? `, ${x.source.publisher}` : ''}` : '');
  if (d.bio) { p(d.bio[l]); doc.moveDown(0.4); }
  for (const c of d.appointments) p(`${c[`title_${l}`]}, ${date(c.start_date, l)}${c.end_date ? ` \u2013 ${date(c.end_date, l)}` : ''}${cite(c)}`);
  for (const f of d.facts) p(`${t(l, `fact.${f.kind}`)}: ${[f[`title_${l}`], f.organization, [f.year_start, f.year_end].filter(Boolean).join('\u2013')].filter(Boolean).join(', ')}${cite(f)}`);
  if (d.lhkpn[0]) for (const w of d.lhkpn) p(`LHKPN ${w.report_year}: ${t(l, 'lhkpn.net')} ${w.rounded ? `${t(l, 'lhkpn.about')} ` : ''}Rp ${fmt(w.net_wealth, l, 0)}${cite(w)}`); else p(`LHKPN: ${t(l, 'profile.not_verified_yet')}`);
  if (!a.provisional) { room(40); doc.moveDown(1); p(t(l, 'report.disclaimer'), { size: 8, color: '#5A616B' }); }
  return finish();
}

export async function cabinetPdf(dataset, period, l) {
  const [o, list] = [await overview(dataset, period), await listOfficials({ dataset, period })];
  const { doc, finish, h2, p, row, room } = await open(l, `ICPM ${period[`name_${l}`]}`, dataset === 'sample');
  doc.font('serif').fontSize(22).fillColor('#111').text(t(l, 'report.cabinet_title'), 54, undefined, { width: 487 });
  p(`${period[`name_${l}`]}. ${t(l, 'report.cabinet_lead', { total: o.total, scored: o.scored, completeness: fmt(o.completeness_median ?? 0, l) })}`); doc.moveDown(0.6);
  h2(t(l, 'dash.distribution'));
  const max = Math.max(1, ...Object.values(o.by_classification));
  for (const b of [...BANDS, INSUFFICIENT]) {
    const n = o.by_classification[b.code] || 0; room(18); const y = doc.y;
    doc.font('sans').fontSize(8.5).fillColor('#222').text(b[l], 54, y + 2, { width: 150, lineBreak: false });
    if (n) doc.rect(208, y + 1, (n / max) * 280, 11).fill(C[b.code]);
    doc.fillColor('#222').text(String(n), 212 + (n / max) * 280, y + 2, { lineBreak: false }); doc.x = 54; doc.y = y + 17;
  }
  if (o.trend.length > 1) {
    const cs = [...BANDS].reverse(), tw = [80, 77, ...cs.map(() => 66)];
    h2(t(l, 'home.trend')); p(t(l, 'home.trend_note'), { size: 8.5, color: '#5A616B' }); doc.moveDown(0.3);
    row([t(l, 'common.period'), num('Median'), ...cs.map((b) => num(t(l, `class_short.${b.code}`)))], tw, { head: true, size: 8 });
    for (const y of o.trend) row([y.code, num(fmt(y.median, l, 1)), ...cs.map((b) => num(String(y.by_classification[b.code] ?? 0)))], tw);
    if (o.period[`note_${l}`]) { doc.moveDown(0.3); p(o.period[`note_${l}`], { size: 8.5, color: '#5A616B' }); }
  }
  h2(t(l, 'report.all_members'));
  const w = [135, 182, 80, 45, 45];
  row([t(l, 'table.name'), t(l, 'table.position'), t(l, 'table.class'), num(t(l, 'table.score')), num(t(l, 'table.data'))], w, { head: true, size: 8 });
  for (const r of list) row([r.full_name, r[`title_${l}`], t(l, `class_short.${r.assessment.classification}`), num(r.assessment.overall === null ? '\u2013' : fmt(r.assessment.overall, l)), num(`${fmt(r.assessment.completeness, l, 0)}%`)], w, { size: 7.5 });
  doc.moveDown(1); p(t(l, list.some((x) => x.assessment.provisional) ? 'report.disclaimer_proxy' : 'report.disclaimer'), { size: 8, color: '#5A616B' });
  return finish();
}

export async function scoresTable(dataset, period, l) {
  const list = await listOfficials({ dataset, period });
  const crit = (await frame(period.scheme)).criteria;
  const pub = new Map((await q("SELECT o.slug, a.result FROM assessments a JOIN officials o ON o.id=a.official_id WHERE a.period_id=$1 AND a.status='published'", [period.id])).map((r) => [r.slug, r.result]));
  const prov = await provisional(period), byId = new Map((await q('SELECT id, slug FROM officials')).map((o) => [o.id, o.slug]));
  for (const [id, r] of prov) if (!pub.has(byId.get(id))) pub.set(byId.get(id), r);
  const head = [t(l, 'table.name'), t(l, 'table.position'), t(l, 'table.institution'), t(l, 'table.category'), t(l, 'table.start'), t(l, 'table.score'), t(l, 'table.class'), t(l, 'score.completeness'), ...crit.map((c) => c[`name_${l}`]), t(l, 'common.period'), t(l, 'table.dataset')];
  const rows = list.map((r) => [r.full_name, r[`title_${l}`], r[`inst_${l}`], t(l, `category.${r.category}`), r.start_date ?? '', r.assessment.overall, label(r.assessment.classification, l), r.assessment.completeness, ...crit.map((c) => pub.get(r.slug)?.criteria.find((x) => x.code === c.code)?.score ?? null), period[`name_${l}`], t(l, `dataset.${dataset}`)]);
  return { head, rows };
}
// A leading = + - @ would run as a formula when opened in a spreadsheet.
const safe = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
export function toCsv({ head, rows }) {
  const e = (v) => { const s = String(safe(v) ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return `\ufeff${[head, ...rows].map((r) => r.map(e).join(',')).join('\r\n')}\r\n`;
}
export async function toXlsx({ head, rows }, sheet) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet(sheet.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1, xSplit: 1 }] });
  ws.columns = head.map((h, i) => ({ header: h, width: i < 3 ? 38 : 16 }));
  rows.forEach((r) => ws.addRow(r.map(safe)));
  ws.getRow(1).font = { bold: true }; ws.getRow(1).alignment = { wrapText: true, vertical: 'top' };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: head.length } };
  return Buffer.from(await wb.xlsx.writeBuffer());
}
