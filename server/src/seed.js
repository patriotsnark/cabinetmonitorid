import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';
import { q, one, tx } from './db.js';
import { audit } from './audit.js';
import { hashPassword } from './auth.js';
import { slugify } from './importer.js';
import { criteria, dimensions, indicators } from '../data/methodology.js';
import { institutions } from '../data/institutions.js';
import * as R from '../data/roster.js';
import { seedSample } from '../data/sample.js';
import * as P from '../data/profiles.js';
import * as W from '../data/wikipedia.js';
import * as X from '../data/proxy.js';
import * as K from '../data/critical.js';
import * as Y from '../data/years.js';
import * as S from '../data/staff.js';
import * as L from '../data/wealth.js';
import { oxford } from '../data/oxford.js';
import { titleCase } from '../../shared/i18n/titlecase.mjs';

export async function seedIfEmpty(log = console.log) {
  if (await one('SELECT 1 FROM criteria')) return false;
  await tx(async (t) => {
    const ins = (table, o) => t.one(`INSERT INTO ${table} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(o));
    for (const [i, [code, weight, a, b, c, d]] of criteria.entries()) await ins('criteria', { code, position: i, weight, name_id: a, name_en: b, desc_id: c, desc_en: d });
    for (const [i, [code, a, b, c, d]] of dimensions.entries()) await ins('dimensions', { code, position: i, name_id: a, name_en: b, desc_id: c, desc_en: d });
    const ind = {};
    for (const [code, criterion_code, dimension_code, weight, method, params, unit, a, b, c, d, spec] of indicators) ind[code] = (await ins('indicators', { code, criterion_code, dimension_code, weight, method, params: JSON.stringify(params), unit_id: unit[0], unit_en: unit[1], name_id: a, name_en: b, guide_id: c, guide_en: d, ministry_specific: !!spec })).id;
    const inst = {};
    for (const { slots, source_hint, ...i } of institutions) {
      inst[i.code] = (await ins('institutions', i)).id;
      for (const [code, s] of Object.entries(slots)) await ins('institution_indicators', { institution_id: inst[i.code], indicator_id: ind[code], name_id: s.name_id, name_en: s.name_en, unit_id: s.unit[0], unit_en: s.unit[1], method: s.method, source_hint });
    }
    const src = {};
    for (const [k, s] of Object.entries(R.sources)) src[k] = (await ins('sources', { ...s, accessed_at: R.CHECKED_ON })).id;
    const per = {};
    for (const y of [2025, 2026]) per[y] = (await ins('periods', { code: String(y), name_id: `Tahun ${y}`, name_en: `Year ${y}`, start_date: `${y}-01-01`, end_date: `${y}-12-31` })).id;

    const off = {};
    const official = async (name, extra = {}) => (off[name] ??= (await ins('officials', { slug: slugify(name), full_name: name, ...extra })).id);
    for (const [name, code, category, ti, te, start, party, s] of R.active) {
      const note = R.rosterNotes[name];
      const id = await official(name, { ...(party ? { party: party === '-' ? 'Nonpartai' : party, party_status: 'pending', party_source_id: src.wiki } : {}), ...(note ? { roster_note_id: note[0], roster_note_en: note[1] } : {}) });
      await ins('appointments', { official_id: id, institution_id: inst[code], category, title_id: ti, title_en: te, start_date: start, source_id: src[s], status: R.sources[s].kind === 'official' && !note ? 'verified' : 'pending' });
    }
    for (const [name, code, category, ti, te, start, s] of R.concurrent) await ins('appointments', { official_id: off[name], institution_id: inst[code], category, title_id: ti, title_en: te, start_date: start, is_primary: false, source_id: src[s] });
    for (const [name, code, category, ti, te, start, end, s] of R.earlier) await ins('appointments', { official_id: off[name], institution_id: inst[code], category, title_id: ti, title_en: te, start_date: start, end_date: end, is_primary: false, source_id: src[s] });
    for (const [name, code, category, ti, te, start, end, ra, rb, s] of R.former) await ins('appointments', { official_id: await official(name), institution_id: inst[code], category, title_id: ti, title_en: te, start_date: start, end_date: end, end_reason_id: ra, end_reason_en: rb, source_id: src[s] });
    for (const [code, category, ti, te, since, na, nb, s] of R.vacancies) await ins('vacancies', { institution_id: inst[code], category, title_id: ti, title_en: te, since, note_id: na, note_en: nb, source_id: src[s] });
    for (const [event_date, a, b, c, d, decree, s] of R.events) await ins('cabinet_events', { event_date, title_id: a, title_en: b, detail_id: c, detail_en: d, decree, source_id: src[s] });

    // The one piece of evidence already found for nearly every institution. Seeded as pending: a person must verify it.
    for (const i of institutions) {
      if (R.bpkExcluded.includes(i.code)) continue;
      await ins('indicator_values', { indicator_id: ind.A1, institution_id: inst[i.code], period_id: per[2025], actual: 4, source_id: src.bpk, origin: 'seed',
        note_id: 'BPK menyatakan seluruh laporan keuangan K/L tahun 2025 memperoleh WTP kecuali Badan Pangan Nasional. Cocokkan dengan LHP per kementerian sebelum memverifikasi.', note_en: 'BPK reported that every 2025 ministry and agency statement received WTP except the National Food Agency. Match against the individual audit report before verifying.' });
    }
    await t.q("INSERT INTO settings (key,value) VALUES ('four_eyes','true'),('sample_enabled','true'),('roster_checked_on',$1)", [JSON.stringify(R.CHECKED_ON)]);
    await titleNames(t);
    await seedSample(ins, ind);
    await audit(t, null, 'seed', 'database', null, null, { roster_checked_on: R.CHECKED_ON, officials: R.active.length });
  });
  const { computeDrafts } = await import('./admin.js');
  for (const p of await q("SELECT * FROM periods WHERE dataset='sample' ORDER BY start_date")) await computeDrafts(p, null, null);
  await q("UPDATE assessments SET status='published', published_at=now() WHERE period_id IN (SELECT id FROM periods WHERE dataset='sample')");
  log('database seeded');
  return true;
}

const MON = { id: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
const longDate = (d, l) => { const [y, m, x] = d.split('-').map(Number); return `${x} ${MON[l][m - 1]} ${y}`; };
const listing = (xs, l) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${xs.length > 2 ? ',' : ''} ${l === 'id' ? 'dan' : 'and'} ${xs.at(-1)}`);
/** A short biography assembled only from sourced posts and education. No other claims. */
export function composeBio(name, posts, schools, l, before = []) {
  const id = l === 'id', now = posts.filter((p) => !p.end_date), old = posts.filter((p) => p.end_date).sort((a, b) => (a.start_date < b.start_date ? -1 : 1)), s = [];
  const main = now.find((p) => p.is_primary) ?? now[0];
  if (main) s.push(id ? `${name} menjabat sebagai ${main.title_id}${main.start_date ? ` sejak ${longDate(main.start_date, l)}` : ''}.` : `${name} has served as ${main.title_en}${main.start_date ? ` since ${longDate(main.start_date, l)}` : ''}.`);
  const also = now.filter((p) => p !== main).map((p) => p[`title_${l}`]);
  if (also.length) s.push(id ? `Jabatan lain yang dipegang adalah ${listing(also, l)}.` : `Also holds the post of ${listing(also, l)}.`);
  if (old.length) s.push(id ? `Jabatan sebelumnya ${listing(old.map((p) => `${p.title_id} (${longDate(p.start_date, l)} sampai ${longDate(p.end_date, l)})`), l)}.` : `Previously ${listing(old.map((p) => `${p.title_en} (${longDate(p.start_date, l)} to ${longDate(p.end_date, l)})`), l)}.`);
  if (before.length) s.push(id ? `Jabatan lain yang tercatat antara lain ${listing(before.map((b) => b.title_id), l)}.` : `Other recorded posts include ${listing(before.map((b) => b.title_en), l)}.`);
  const uni = [...new Set(schools)];
  if (uni.length) s.push(id ? `Riwayat pendidikan yang tercatat meliputi ${listing(uni, l)}.` : `Recorded education includes ${listing(uni, l)}.`);
  return s.join(' ');
}

/** Names stored in the database follow the same title case as the interface. */
async function titleNames(t) {
  for (const [table, key] of [['indicators', 'id'], ['institution_indicators', null], ['cabinet_events', 'id']]) {
    const col = table === 'cabinet_events' ? 'title' : 'name';
    for (const r of await t.q(`SELECT * FROM ${table}`)) {
      const v = [titleCase(r[`${col}_id`], 'id'), titleCase(r[`${col}_en`], 'en')];
      if (key) await t.q(`UPDATE ${table} SET ${col}_id=$1, ${col}_en=$2 WHERE id=$3`, [...v, r.id]);
      else await t.q('UPDATE institution_indicators SET name_id=$1, name_en=$2 WHERE institution_id=$3 AND indicator_id=$4', [...v, r.institution_id, r.indicator_id]);
    }
  }
}

/** Loads the researched profile data once per version, on new and existing installations alike. */
export async function enrich(log = console.log) {
  const have = (await one("SELECT value FROM settings WHERE key='profile_data_version'"))?.value ?? 0;
  if (have >= S.VERSION) return false;
  if (have < P.VERSION) await tx(async (t) => {
    const ins = (table, o) => t.one(`INSERT INTO ${table} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(o));
    await titleNames(t);
    const src = {};
    for (const [k, s] of Object.entries(P.sources)) src[k] = (await t.one('SELECT id FROM sources WHERE url=$1 ORDER BY id LIMIT 1', [s.url]))?.id ?? (await ins('sources', { ...s, accessed_at: R.CHECKED_ON })).id;
    const off = new Map((await t.q("SELECT id, full_name FROM officials WHERE dataset='official'")).map((o) => [o.full_name, o.id]));
    for (const x of P.lhkpn) {
      if (!off.has(x.name)) continue;
      if (await t.one('SELECT 1 FROM lhkpn WHERE official_id=$1 AND report_year=$2 AND report_date IS NOT DISTINCT FROM $3::date', [off.get(x.name), x.year, x.date])) continue;
      await ins('lhkpn', { official_id: off.get(x.name), report_year: x.year, report_date: x.date, net_reported: x.net, rounded: x.rounded, source_id: src[x.source] });
    }
    const LV = { S1: ['Sarjana', "Bachelor's Degree"], S2: ['Magister', "Master's Degree"], S3: ['Doktor', 'Doctorate'], Spesialis: ['Dokter Spesialis', 'Medical Specialist'] };
    for (const e of P.education) if (off.has(e.name)) await ins('official_facts', { official_id: off.get(e.name), kind: 'education', title_id: e.level ? `${LV[e.level][0]}${e.fid ? `, ${e.fid}` : ''}` : e.org, title_en: e.level ? `${LV[e.level][1]}${e.fen ? `, ${e.fen}` : ''}` : e.org, organization: e.level ? e.org : null, degree: /^S\d$/.test(e.level) ? e.level : null, year_end: e.year || null, source_id: src[e.source] });
    for (const [n, a, b, org, y1, y2, s] of P.publicPositions) if (off.has(n)) await ins('official_facts', { official_id: off.get(n), kind: 'public_position', title_id: a, title_en: b, organization: org, year_start: y1 || null, year_end: y2 || null, source_id: src[s] });
    for (const [n, p] of P.party) await t.q("UPDATE officials SET party=$2, party_status='pending', party_source_id=$3 WHERE full_name=$1 AND party IS NULL", [n, p, src.pejabat]);
    const per = await t.one("SELECT id FROM periods WHERE code='2025'"), ind = await t.one("SELECT id FROM indicators WHERE code='A3'");
    for (const [code, v, s] of P.disclosure) { const i = await t.one('SELECT id FROM institutions WHERE code=$1', [code]); if (i && per) await ins('indicator_values', { indicator_id: ind.id, institution_id: i.id, period_id: per.id, target: 100, actual: v, source_id: src[s], origin: 'seed' }); }
    for (const [name, oid] of off) {
      const posts = await t.q("SELECT * FROM appointments WHERE official_id=$1 AND status<>'rejected' ORDER BY is_primary DESC, start_date", [oid]);
      const schools = (await t.q("SELECT coalesce(organization, title_id) AS u FROM official_facts WHERE official_id=$1 AND kind='education' AND status<>'rejected' ORDER BY id", [oid])).map((r) => r.u);
      await t.q("UPDATE officials SET bio_id=$2, bio_en=$3, bio_source_id=$4, bio_status='pending' WHERE id=$1 AND bio_id IS NULL", [oid, composeBio(name, posts, schools, 'id'), composeBio(name, posts, schools, 'en'), posts[0]?.source_id ?? null]);
    }
    await t.q("INSERT INTO settings (key,value) VALUES ('profile_data_version',$1::jsonb),('show_pending','true') ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(P.VERSION)]);
    await audit(t, null, 'enrich', 'database', null, null, { version: P.VERSION, lhkpn: P.lhkpn.length, education: P.education.length });
  });
  await enrichProxy();
  await enrichCritical();
  await enrichYears();
  await enrichStaff();
  await q("UPDATE settings SET value=$1 WHERE key='profile_data_version'", [JSON.stringify(S.VERSION)]);
  log('profile data loaded');
  return true;
}

/** Versions 5 and 6: civil servants at each institution, and LHKPN figures that were still missing. What an administrator entered stays. */
async function enrichStaff() {
  await tx(async (t) => {
    const src = {};
    for (const [k, s] of Object.entries(S.sources)) src[k] = (await t.one('SELECT id FROM sources WHERE url=$1 ORDER BY id LIMIT 1', [s.url]))?.id ?? (await t.one(`INSERT INTO sources (${Object.keys(s).join(',')},accessed_at) VALUES (${Object.keys(s).map((_, i) => `$${i + 1}`).join(',')},$${Object.keys(s).length + 1}) RETURNING id`, [...Object.values(s), '2026-12-25'])).id;
    for (const [code, n, s, d] of S.staff) await t.q("UPDATE institutions SET staff=$2, staff_as_of=$3, staff_note_id=$4, staff_note_en=$5, staff_source_id=$6 WHERE code=$1 AND dataset='official' AND staff IS NULL", [code, n, d, ...(S.notes[code] ?? [null, null]), src[s]]);
    for (const [code, [id, en]] of Object.entries(S.absent)) await t.q("UPDATE institutions SET staff_note_id=$2, staff_note_en=$3 WHERE code=$1 AND dataset='official' AND staff IS NULL AND staff_note_id IS NULL", [code, id, en]);
    const off = new Map((await t.q("SELECT id, full_name FROM officials WHERE dataset='official'")).map((o) => [o.full_name, o.id]));
    for (const x of L.wealth) {
      if (!off.has(x.name)) throw new Error(`unknown official in wealth.js: ${x.name}`);
      if (await t.one('SELECT 1 FROM lhkpn WHERE official_id=$1 AND report_year=$2', [off.get(x.name), x.year])) continue;
      const [title, publisher, url, published] = L.sources[x.source];
      const sid = (await t.one('SELECT id FROM sources WHERE url=$1 ORDER BY id LIMIT 1', [url]))?.id ?? (await t.one("INSERT INTO sources (title,publisher,url,kind,published_at,accessed_at) VALUES ($1,$2,$3,'media',$4,'2026-12-25') RETURNING id", [title, publisher, url, published])).id;
      await t.q('INSERT INTO lhkpn (official_id,report_year,report_date,net_reported,rounded,source_id) VALUES ($1,$2,$3,$4,false,$5)', [off.get(x.name), x.year, x.date, x.net, sid]);
    }
    await audit(t, null, 'enrich', 'database', null, null, { version: S.VERSION, staff: S.staff.length, lhkpn: L.wealth.length });
  });
}

/** Version 2: proxy indicators for every institution, two corrected seats, education, and careers from Wikipedia. */
async function enrichProxy() {
  await tx(async (t) => {
    const ins = (table, o) => t.one(`INSERT INTO ${table} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(o));
    if (await t.one("SELECT 1 FROM indicators WHERE scheme='proxy'")) return;
    const src = {};
    const source = async (k, s) => (src[k] ??= (await t.one('SELECT id FROM sources WHERE url=$1 ORDER BY id LIMIT 1', [s.url]))?.id ?? (await ins('sources', { ...s, accessed_at: R.CHECKED_ON })).id);
    for (const [k, s] of Object.entries({ ...X.sources, ...W.lhkpnSources, ...W.rosterSources })) await source(k, s);
    const inst = new Map((await t.q("SELECT id, code FROM institutions WHERE dataset='official'")).map((i) => [i.code, i.id]));

    // Two seats that changed after the first check.
    const cur = (name, code) => t.one('SELECT a.id FROM appointments a JOIN officials o ON o.id=a.official_id WHERE o.full_name=$1 AND a.institution_id=$2 AND a.end_date IS NULL', [name, inst.get(code)]);
    const swap = async (old, code, end, ra, rb, name, ti, te, start, s, party) => {
      const a = await cur(old, code);
      if (!a || !inst.has(code)) return;
      await t.q('UPDATE appointments SET end_date=$2, end_reason_id=$3, end_reason_en=$4 WHERE id=$1', [a.id, end, ra, rb]);
      const o = (await t.one("SELECT id FROM officials WHERE full_name=$1 AND dataset='official'", [name])) ?? (await ins('officials', { slug: slugify(name), full_name: name, ...(party ? { party, party_status: 'pending', party_source_id: src.wikikmp } : {}) }));
      await ins('appointments', { official_id: o.id, institution_id: inst.get(code), category: 'cabinet_level', title_id: ti, title_en: te, start_date: start, source_id: src[s] });
    };
    await swap('Muhammad Qodari', 'bakom', '2026-10-02', 'Digantikan Syahganda Nainggolan', 'Replaced by Syahganda Nainggolan', 'Syahganda Nainggolan', 'Kepala Badan Komunikasi Pemerintah', 'Head of the Government Communication Agency', '2026-10-02', 'wikikmp', 'Nonpartai');
    await swap('Listyo Sigit Prabowo', 'ksp', '2026-11-04', 'Diberhentikan melalui Keputusan Presiden, digantikan Plt Ariyo Windutomo', 'Dismissed by Presidential Decree, replaced by Ariyo Windutomo as acting chief', 'Ariyo Windutomo', 'Pelaksana Tugas Kepala Staf Kepresidenan', 'Acting Presidential Chief of Staff', '2026-11-04', 'cnnksp', null);
    for (const [d, a, b, c, e, s] of [['2026-10-02', 'Kepala Badan Komunikasi Pemerintah Baru', 'New Head of the Government Communication Agency', 'Syahganda Nainggolan menggantikan Muhammad Qodari.', 'Syahganda Nainggolan replaced Muhammad Qodari.', 'wikikmp'], ['2026-11-04', 'Pelaksana Tugas Kepala Staf Kepresidenan', 'Acting Presidential Chief of Staff', 'Presiden memberhentikan Listyo Sigit Prabowo dan menunjuk Ariyo Windutomo sebagai pelaksana tugas.', 'The President dismissed Listyo Sigit Prabowo and appointed Ariyo Windutomo as acting chief.', 'cnnksp']]) if (!(await t.one('SELECT 1 FROM cabinet_events WHERE event_date=$1 AND title_id=$2', [d, a]))) await ins('cabinet_events', { event_date: d, title_id: a, title_en: b, detail_id: c, detail_en: e, source_id: src[s] });
    await t.q("INSERT INTO settings (key,value) VALUES ('roster_checked_on',$1),('show_provisional','true') ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value", [JSON.stringify(R.CHECKED_ON)]);

    // Proxy indicators and one value for each institution.
    for (const [code, [a, b, c, d]] of Object.entries(X.criteria)) await t.q('UPDATE criteria SET proxy_name_id=$2, proxy_name_en=$3, proxy_desc_id=$4, proxy_desc_en=$5 WHERE code=$1', [code, a, b, c, d]);
    const ind = {};
    for (const [code, criterion_code, dimension_code, weight, method, params, unit, a, b, g] of X.indicators) ind[code] = (await ins('indicators', { code, scheme: 'proxy', criterion_code, dimension_code, weight, method, params: JSON.stringify(params), unit_id: unit[0], unit_en: unit[1], name_id: titleCase(a, 'id'), name_en: titleCase(b, 'en'), guide_id: g[0], guide_en: g[1] })).id;
    const per = await t.one("SELECT id FROM periods WHERE code='2025' AND dataset='official'");
    const bpk = (await t.one("SELECT source_id FROM indicator_values v JOIN indicators i ON i.id=v.indicator_id WHERE i.code='A1' AND v.origin='seed' LIMIT 1"))?.source_id;
    if (per) {
      await t.q("UPDATE periods SET scheme='proxy' WHERE id=$1", [per.id]);
      const spbe = new Map(X.spbe.map(([c, v, from]) => [c, { v: Number(v), from }]));
      for (const [code, id] of inst) {
        const st = X.stand[code], m = X.spi_.get(st ? st[0] : code), base = { institution_id: id, period_id: per.id, origin: 'seed' };
        if (m) for (const [k, col] of Object.entries(X.spiColumn)) await ins('indicator_values', { ...base, indicator_id: ind[k], target: 100, actual: m[col], source_id: src.spi, note_id: `Responden: ${m.n_int} internal dan ${m.n_ext} eksternal.`, note_en: `Respondents: ${m.n_int} internal and ${m.n_ext} external.`, ...(st ? { basis: st[1], basis_id: st[2], basis_en: st[3] } : {}) });
        const s = spbe.get(code);
        if (s) await ins('indicator_values', { ...base, indicator_id: ind.X8, target: 5, actual: s.v, source_id: src.spbe, ...(s.from ? { basis: X.spbeReference.has(code) ? 'reference' : 'predecessor', basis_id: `Indeks SPBE 2024 diukur pada ${s.from}.`, basis_en: `The 2024 SPBE index was measured at ${s.from}.` } : {}) });
        if (bpk) await ins('indicator_values', { ...base, indicator_id: ind.X9, actual: 4, source_id: bpk, note_id: 'BPK menyatakan seluruh laporan keuangan K/L tahun 2025 memperoleh WTP kecuali Badan Pangan Nasional.', note_en: 'BPK reported that every 2025 ministry and agency statement received an unqualified opinion except the National Food Agency.' });
      }
    }

    // Education, careers, and wealth reports.
    const off = new Map((await t.q("SELECT id, full_name FROM officials WHERE dataset='official'")).map((o) => [o.full_name, o.id]));
    const page = (n) => source(`w:${n}`, { title: `${W.pageTitle(n)}`, publisher: 'Wikipedia bahasa Indonesia', url: W.pageUrl(n), kind: 'reference', published_at: null });
    const LV = { S1: ['Sarjana', "Bachelor's Degree"], S2: ['Magister', "Master's Degree"], S3: ['Doktor', 'Doctorate'] };
    for (const line of W.education.split('\n')) {
      const [n, rest] = line.split('|');
      if (!off.has(n) || (await t.one("SELECT 1 FROM official_facts WHERE official_id=$1 AND kind='education' AND status<>'rejected'", [off.get(n)]))) continue;
      for (const x of rest.split(';')) { const [lv, org, y] = x.split(':'); await ins('official_facts', { official_id: off.get(n), kind: 'education', title_id: lv ? LV[lv][0] : org, title_en: lv ? LV[lv][1] : org, organization: lv ? org : null, degree: lv || null, year_end: y || null, source_id: await page(n) }); }
    }
    for (const [text, own] of [[W.careers, false], [W.careersText, true]]) for (const line of text.split('\n')) {
      const [n, rest] = line.split('|');
      if (!off.has(n)) continue;
      for (const x of rest.split(';')) {
        const [title, y1, y2] = x.split('~'), [ti, te] = own ? title.split('^') : [title, W.toEnglish(title)];
        if (await t.one('SELECT 1 FROM official_facts WHERE official_id=$1 AND title_id=$2 AND kind<>$3', [off.get(n), ti, 'education'])) continue;
        await ins('official_facts', { official_id: off.get(n), kind: W.careerKind(ti), title_id: ti, title_en: te, year_start: y1 || null, year_end: y2 || null, source_id: await page(n) });
      }
    }
    for (const line of W.lhkpn.split('\n')) {
      const [n, net, date, year, s, rounded] = line.split('|');
      if (!off.has(n) || (await t.one('SELECT 1 FROM lhkpn WHERE official_id=$1 AND report_year=$2 AND (net_reported=$3 OR report_date IS NOT DISTINCT FROM $4::date)', [off.get(n), year, net, date || null]))) continue;
      await ins('lhkpn', { official_id: off.get(n), report_year: year, report_date: date || null, net_reported: net, rounded: !!rounded, source_id: src[s] });
    }
    for (const [name, oid] of off) {
      const posts = await t.q("SELECT * FROM appointments WHERE official_id=$1 AND status<>'rejected' ORDER BY is_primary DESC, start_date", [oid]);
      const facts = await t.q("SELECT * FROM official_facts WHERE official_id=$1 AND status<>'rejected' ORDER BY id", [oid]);
      const schools = facts.filter((x) => x.kind === 'education').map((x) => x.organization ?? x.title_id), before = facts.filter((x) => ['public_position', 'career'].includes(x.kind)).slice(0, 3);
      // Only texts the platform composed itself are renewed. Anything a person edited or verified stays.
      await t.q("UPDATE officials SET bio_id=$2, bio_en=$3, bio_source_id=coalesce(bio_source_id,$4), bio_status='pending' WHERE id=$1 AND (bio_id IS NULL OR (bio_status='pending' AND NOT EXISTS (SELECT 1 FROM audit_log l WHERE l.entity='officials' AND l.entity_id=$1::text AND l.action='update')))", [oid, composeBio(name, posts, schools, 'id', before), composeBio(name, posts, schools, 'en', before), posts[0]?.source_id ?? null]);
    }
    await audit(t, null, 'enrich', 'database', null, null, { version: W.VERSION, institutions: inst.size });
  });
}

/** Version 3: stricter reading of the same evidence, Ombudsman and disclosure results, critical notes, and institution logos. */
async function enrichCritical() {
  const dir = path.join(config.root, 'data/emblems'), credits = JSON.parse(await fs.readFile(path.join(dir, 'credits.json'), 'utf8'));
  await tx(async (t) => {
    const ins = (table, o) => t.one(`INSERT INTO ${table} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(o));
    if (await t.one("SELECT 1 FROM indicators WHERE code='X14'")) return;
    const src = {};
    for (const [k, s] of Object.entries(K.sources)) src[k] = (await t.one('SELECT id FROM sources WHERE url=$1 ORDER BY id LIMIT 1', [s.url]))?.id ?? (await ins('sources', { ...s, accessed_at: R.CHECKED_ON })).id;
    const inst = new Map((await t.q("SELECT id, code FROM institutions WHERE dataset='official'")).map((i) => [i.code, i.id]));
    for (const [code, [weight, method, params, a, b]] of Object.entries(K.rules)) await t.q("UPDATE indicators SET weight=$2, method=$3, params=$4, guide_id=$5, guide_en=$6 WHERE code=$1 AND scheme='proxy'", [code, weight, method, JSON.stringify(params), a, b]);
    const ind = {};
    for (const [code, criterion_code, dimension_code, weight, method, params, unit, a, b, g] of K.added) ind[code] = (await ins('indicators', { code, scheme: 'proxy', criterion_code, dimension_code, weight, method, params: JSON.stringify(params), unit_id: unit[0], unit_en: unit[1], name_id: titleCase(a, 'id'), name_en: titleCase(b, 'en'), guide_id: g[0], guide_en: g[1] })).id;
    const per = await t.one("SELECT id FROM periods WHERE code='2025' AND dataset='official'");
    if (per) {
      const base = { period_id: per.id, origin: 'seed' };
      for (const [c, v, a, b] of K.ombudsman) if (inst.has(c)) await ins('indicator_values', { ...base, indicator_id: ind.X14, institution_id: inst.get(c), actual: v, source_id: src.omb, ...(a ? { basis: 'predecessor', basis_id: a, basis_en: b } : {}) });
      for (const [c, id] of inst) if (!K.formedLater.includes(c)) await ins('indicator_values', { ...base, indicator_id: ind.X15, institution_id: id, actual: K.notInformative.includes(c) ? 0 : 1, source_id: src.kip });
      for (const [c, a, b, s] of K.notes) if (inst.has(c)) await ins('findings', { institution_id: inst.get(c), period_id: per.id, kind: 'weakness', text_id: a, text_en: b, source_id: src[s] });
      for (const [name, v] of K.celios) {
        const o = await t.one("SELECT o.id, a.institution_id FROM officials o JOIN appointments a ON a.official_id=o.id AND a.end_date IS NULL WHERE o.full_name=$1 AND o.dataset='official' ORDER BY a.is_primary DESC LIMIT 1", [name]);
        const n = (l) => `${v < 0 ? '\u2212' : '+'}${Math.abs(v).toLocaleString(l)}`;
        if (o) await ins('findings', { official_id: o.id, institution_id: o.institution_id, period_id: per.id, kind: v < 0 ? 'weakness' : 'achievement', source_id: src.celios,
          text_id: `Skor ${n('id-ID')} dalam survei CELIOS 2026 terhadap 994 warga, yaitu selisih penilaian terbaik dan terburuk. Termasuk ${v < 0 ? 'sepuluh terendah' : 'sepuluh tertinggi'}.`, text_en: `Score of ${n('en-GB')} in the 2026 CELIOS survey of 994 residents, the gap between best and worst ratings. Among the ten ${v < 0 ? 'lowest' : 'highest'}.` });
      }
    }
    // Logos an administrator has already installed stay as they are.
    for (const [c, x] of Object.entries(credits)) {
      if (!(await t.one('SELECT 1 FROM institutions WHERE id=$1 AND emblem_asset_id IS NULL', [inst.get(c) ?? 0]))) continue;
      const data = await fs.readFile(path.join(dir, `${c}.webp`));
      const a = await ins('assets', { kind: 'emblem', mime: 'image/webp', data, width: x.w, height: x.h, sha256: createHash('sha256').update(data).digest('hex'), original_name: x.file });
      await t.q('UPDATE institutions SET emblem_asset_id=$2, emblem_credit=$3, emblem_source_url=$4, emblem_license=$5 WHERE id=$1', [inst.get(c), a.id, x.credit.slice(0, 200), x.page, x.license]);
    }
    await audit(t, null, 'enrich', 'database', null, null, { version: K.VERSION, logos: Object.keys(credits).length });
  });
}

/** Version 4: 2024, 2025, and 2026 side by side, SAKIP and IPP results, coordinating ministries as groups, tidier wording. */
async function enrichYears() {
  await tx(async (t) => {
    const ins = (table, o) => t.one(`INSERT INTO ${table} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(o));
    if (await t.one("SELECT 1 FROM indicators WHERE code='X16'")) return;
    const src = {}, byUrl = async (u) => (await t.one('SELECT id FROM sources WHERE url=$1 ORDER BY id LIMIT 1', [u]))?.id;
    for (const [k, s] of Object.entries(Y.sources)) src[k] = (await byUrl(s.url)) ?? (await ins('sources', { ...s, accessed_at: R.CHECKED_ON })).id;
    for (const [k, s] of [['spi', X.sources.spi], ['spbe', X.sources.spbe], ['omb', K.sources.omb]]) src[k] = await byUrl(s.url);

    // Wording: serial commas and the official name of the newest coordinating ministry.
    const swap = async (table, cols, pairs) => { for (const c of cols) for (const [a, b] of pairs) await t.q(`UPDATE ${table} SET ${c}=replace(${c},$1,$2) WHERE position($1 in ${c})>0`, [a, b]); };
    const en = { institutions: ['name_en'], institution_indicators: ['name_en'], appointments: ['title_en', 'end_reason_en'], criteria: ['desc_en'], dimensions: ['desc_en'], indicators: ['name_en', 'guide_en'], cabinet_events: ['title_en', 'detail_en'], official_facts: ['title_en'], officials: ['bio_en'], findings: ['text_en'], indicator_values: ['basis_en', 'note_en'], vacancies: ['title_en', 'note_en'] };
    for (const [table, cols] of Object.entries(en)) await swap(table, cols, [...oxford, ['Downstream Industry and Energy Transition', 'Downstream Industry and Energy']]);
    for (const [table, cols] of Object.entries({ institutions: ['name_id'], appointments: ['title_id'], officials: ['bio_id'], cabinet_events: ['title_id', 'detail_id'] })) await swap(table, cols, [['Hilirisasi dan Transisi Energi', 'Hilirisasi dan Energi']]);
    const inst = new Map((await t.q("SELECT id, code FROM institutions WHERE dataset='official'")).map((i) => [i.code, i.id]));
    for (const [code, id] of inst) await t.q('UPDATE institutions SET sector=$2 WHERE id=$1', [id, Y.sector(code)]);
    for (const [a, b] of Object.entries(Y.sampleSector)) await t.q("UPDATE institutions SET sector=$2 WHERE dataset='sample' AND sector=$1", [a, b]);

    // Indicators and their shares.
    for (const [code, [a, b, c, d]] of Object.entries(Y.criteria)) await t.q('UPDATE criteria SET proxy_name_id=$2, proxy_name_en=$3, proxy_desc_id=$4, proxy_desc_en=$5 WHERE code=$1', [code, a, b, c, d]);
    for (const [code, w] of Object.entries(Y.weights)) await t.q("UPDATE indicators SET weight=$2 WHERE code=$1 AND scheme='proxy'", [code, w]);
    for (const [code, [a, b]] of Object.entries(Y.guides)) await t.q("UPDATE indicators SET guide_id=$2, guide_en=$3 WHERE code=$1 AND scheme='proxy'", [code, a, b]);
    for (const [code, points] of Object.entries(Y.points24)) await t.q("UPDATE indicators SET params=params || jsonb_build_object('periods', jsonb_build_object('2024', jsonb_build_object('points', $2::jsonb))) WHERE code=$1 AND scheme='proxy'", [code, JSON.stringify(points)]);
    for (const [code, criterion_code, dimension_code, weight, method, params, unit, a, b, g] of Y.added) await ins('indicators', { code, scheme: 'proxy', criterion_code, dimension_code, weight, method, params: JSON.stringify(params), unit_id: unit[0], unit_en: unit[1], name_id: titleCase(a, 'id'), name_en: titleCase(b, 'en'), guide_id: g[0], guide_en: g[1] });
    const ind = Object.fromEntries((await t.q("SELECT id, code FROM indicators WHERE scheme='proxy'")).map((i) => [i.code, i.id]));

    // Periods. A 2026 that an organization has already published on the full framework is left alone.
    const period = async (y) => {
      const p = (await t.one("SELECT * FROM periods WHERE code=$1 AND dataset='official'", [String(y)])) ?? (await ins('periods', { code: String(y), name_id: `Tahun ${y}`, name_en: `Year ${y}`, start_date: `${y}-01-01`, end_date: `${y}-12-31` }));
      const own = await t.one("SELECT 1 FROM assessments WHERE period_id=$1 UNION ALL SELECT 1 FROM indicator_values WHERE period_id=$1 AND origin<>'seed' LIMIT 1", [p.id]);
      if (p.scheme !== 'proxy' && own) return null;
      await t.q("UPDATE periods SET scheme='proxy', note_id=$2, note_en=$3 WHERE id=$1", [p.id, ...(Y.periodNotes[y] ?? [null, null])]);
      return p.id;
    };
    const per = { 2024: await period(2024), 2025: await period(2025), 2026: await period(2026) };
    const add = (o) => ins('indicator_values', { origin: 'seed', ...o });
    if (per[2025]) {
      await t.q("UPDATE indicator_values v SET data_year=CASE WHEN i.code='X8' THEN 2024 ELSE 2025 END FROM indicators i WHERE i.id=v.indicator_id AND i.scheme='proxy' AND v.period_id=$1 AND v.data_year IS NULL AND v.origin='seed'", [per[2025]]);
      for (const [c, , v] of Y.sakip) if (v && inst.has(c)) await add({ indicator_id: ind.X16, institution_id: inst.get(c), period_id: per[2025], actual: v, source_id: src.sakip, data_year: 2025 });
      for (const [c, , v] of Y.ipp) if (v && inst.has(c)) await add({ indicator_id: ind.X17, institution_id: inst.get(c), period_id: per[2025], actual: v, source_id: src.ipp, data_year: 2025 });
    }
    if (per[2026] && per[2025]) {
      // The latest figure carries over until the 2026 edition is out. The 2026 disclosure results name no full list, so that indicator stays empty.
      await t.q(`INSERT INTO indicator_values (indicator_id, institution_id, period_id, baseline, target, actual, source_id, page, quote, note_id, note_en, origin, basis, basis_id, basis_en, data_year)
        SELECT v.indicator_id, v.institution_id, $1, v.baseline, v.target, v.actual, v.source_id, v.page, v.quote, v.note_id, v.note_en, 'seed', v.basis, v.basis_id, v.basis_en, v.data_year
        FROM indicator_values v JOIN indicators i ON i.id=v.indicator_id WHERE v.period_id=$2 AND v.origin='seed' AND v.status<>'rejected' AND i.scheme='proxy' AND i.code NOT IN ('X15','X17')`, [per[2026], per[2025]]);
      for (const [c, , , v] of Y.ipp) if (v && inst.has(c)) await add({ indicator_id: ind.X17, institution_id: inst.get(c), period_id: per[2026], actual: v, source_id: src.ipp, data_year: 2026 });
      for (const n of Y.notes2026) await t.q("UPDATE findings SET period_id=$1 WHERE period_id=$2 AND text_id LIKE $3 AND created_by IS NULL", [per[2026], per[2025], `${n}%`]);
    }
    if (per[2024]) {
      const spbe = new Map(X.spbe.map(([c, v, from]) => [c, { v: Number(v), from }]));
      for (const [code, id] of inst) {
        const st = Y.stand24[code], m = Y.spi24.get(st ? st[0] : code), base = { institution_id: id, period_id: per[2024], data_year: 2024 }, basis = st ? { basis: st[1], basis_id: st[2], basis_en: st[3] } : {};
        if (m) for (const [k, col] of Object.entries(X.spiColumn)) await add({ ...base, ...basis, indicator_id: ind[k], target: 100, actual: m[col], source_id: src.spi24 });
        const s = spbe.get(code);
        if (s) await add({ ...base, indicator_id: ind.X8, target: 5, actual: s.v, source_id: src.spbe, ...(s.from ? { basis: X.spbeReference.has(code) ? 'reference' : 'predecessor', basis_id: `Indeks SPBE 2024 diukur pada ${s.from}.`, basis_en: `The 2024 SPBE index was measured at ${s.from}.` } : {}) });
        await add({ ...base, ...(Y.wdp24.includes(code) ? {} : basis), indicator_id: ind.X9, actual: Y.wdp24.includes(code) ? 3 : 4, source_id: src.bpk24, note_id: 'BPK memberi WTP untuk laporan keuangan K/L tahun 2024 kecuali Badan Pangan Nasional dan Badan Karantina Indonesia.', note_en: 'BPK gave the 2024 ministry and agency statements an unqualified opinion, except the National Food Agency and the Indonesian Quarantine Agency.' });
      }
      for (const [c, v] of Y.sakip) if (v && inst.has(c)) await add({ indicator_id: ind.X16, institution_id: inst.get(c), period_id: per[2024], actual: v, source_id: src.sakip, data_year: 2024 });
      for (const [c, v] of Y.ipp) if (v && inst.has(c)) await add({ indicator_id: ind.X17, institution_id: inst.get(c), period_id: per[2024], actual: v, source_id: src.ipp, data_year: 2024 });
      for (const [c, v, mark, before] of Y.ombudsman24) await add({ indicator_id: ind.X14, institution_id: inst.get(c), period_id: per[2024], actual: v, source_id: src.omb24, data_year: 2024, note_id: `Nilai kepatuhan ${mark}.`, note_en: `Compliance mark ${mark.replace(',', '.')}.`, ...(before ? { basis: 'predecessor', basis_id: Y.stand24[c][2], basis_en: Y.stand24[c][3] } : {}) });
    }
    await audit(t, null, 'enrich', 'database', null, null, { version: Y.VERSION, periods: Object.keys(per).filter((y) => per[y]) });
  });
}

export async function createUser({ email, name, role, password, mustChange = false }) {
  const generated = !password;
  password ??= randomBytes(15).toString('base64url');
  const hash = await hashPassword(password);
  const u = await tx(async (t) => {
    const r = await t.one('INSERT INTO users (email,name,role,password_hash,must_change_password) VALUES (lower($1),$2,$3,$4,$5) RETURNING id,email,role', [email, name, role, hash, generated || mustChange]);
    await audit(t, null, 'create', 'users', r.id, null, r);
    return r;
  });
  return { ...u, password: generated ? password : undefined };
}
