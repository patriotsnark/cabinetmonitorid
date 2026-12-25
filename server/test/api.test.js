// Runs against a real PostgreSQL database. Set TEST_DATABASE_URL. The database is wiped first.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
const url = process.env.TEST_DATABASE_URL;
if (!url || !/test/.test(new URL(url).pathname)) throw new Error('TEST_DATABASE_URL must point to a database with "test" in its name');
process.env.DATABASE_URL = url; process.env.SECURE_COOKIES = 'false'; process.env.ANTHROPIC_API_KEY = '';
const { pool, q, one, migrate } = await import('../src/db.js');
const { buildApp } = await import('../src/app.js');
const { seedIfEmpty, enrich, createUser } = await import('../src/seed.js');
const { config } = await import('../src/config.js');
const { default: ExcelJS } = await import('exceljs');
const { default: sharp } = await import('sharp');
const { default: PDFDocument } = await import('pdfkit');

let app; const S = {};
const PW = 'uji-coba-lokal-123';
const V = '/api/v1', A = `${V}/admin`;
const get = async (u, who) => { const r = await app.inject({ url: u, headers: who ? { cookie: S[who].cookie } : {} }); return { s: r.statusCode, b: r.headers['content-type']?.includes('json') ? r.json() : r.rawPayload, h: r.headers }; };
const send = async (method, u, payload, who, extra = {}) => { const r = await app.inject({ method, url: u, payload, headers: { cookie: S[who]?.cookie ?? '', 'x-csrf-token': S[who]?.csrf ?? '', ...extra } }); return { s: r.statusCode, b: r.json(), h: r.headers }; };
const post = (u, p, w) => send('POST', u, p, w);
const upload = (u, file, name, fields, who) => { const B = 'xxBOUNDARYxx'; const parts = Object.entries(fields).map(([k, v]) => Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`)); parts.push(Buffer.from(`--${B}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`), file, Buffer.from(`\r\n--${B}--\r\n`)); return send('POST', u, Buffer.concat(parts), who, { 'content-type': `multipart/form-data; boundary=${B}` }); };
const src = { title: 'LKj uji', url: 'https://contoh.go.id/lkj', kind: 'official' };

before(async () => {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate(() => {}); await seedIfEmpty(() => {}); await enrich(() => {});
  // The official years use the public indicators. The full framework is exercised on a period of its own.
  await pool.query("INSERT INTO periods (code,name_id,name_en,start_date,end_date,scheme) VALUES ('uji','Periode Uji','Test Period','2026-01-01','2026-12-31','core')");
  app = await buildApp({ logger: false, rateMax: 100000 });
  for (const role of ['admin', 'analyst', 'verifier']) {
    await createUser({ email: `${role}@uji.test`, name: role, role, password: PW });
    const r = await app.inject({ method: 'POST', url: `${A}/auth/login`, payload: { email: `${role}@uji.test`, password: PW } });
    S[role] = { cookie: r.headers['set-cookie'].split(';')[0], csrf: r.json().csrf, raw: r.headers['set-cookie'] };
  }
  S.look = (await get(`${A}/lookups`, 'admin')).b;
});
after(async () => { await app.close(); await pool.end(); });
const id = (list, k, v) => S.look[list].find((x) => x[k] === v).id;

test('official directory holds serving members only, each with a provisional institutional score', async () => {
  const r = (await get(`${V}/officials`)).b;
  assert.equal(r.total, 123); assert.ok(r.items.every((x) => x.end_date === null && x.assessment.overall > 0 && x.assessment.provisional && !x.assessment.published));
  assert.ok(!r.items.some((x) => /contoh/i.test(x.full_name)));
  const f = (await get(`${V}/officials?status=former`)).b; assert.equal(f.total, 13); assert.ok(f.items.every((x) => x.assessment.overall === null)); assert.ok(f.items.some((x) => x.full_name === 'Andi Amran Sulaiman'));
});
test('search and filters', async () => {
  assert.deepEqual((await get(`${V}/officials?q=menteri%20keuangan&category=minister`)).b.items.map((x) => x.full_name), ['Suahasil Nazara']);
  assert.ok((await get(`${V}/officials?q=energy`)).b.items.some((x) => x.full_name === 'Bahlil Lahadalia'), 'concurrent post is searchable');
  assert.equal((await get(`${V}/officials?category=coordinating`)).b.total, 8);
  assert.equal((await get(`${V}/officials?dataset=sample&classification=poor`)).b.total, 1);
  assert.equal((await get(`${V}/officials?dataset=x`)).s, 400);
});
test('agriculture seat is reported vacant', async () => assert.deepEqual((await get(`${V}/overview`)).b.vacancies.map((v) => [v.institution, v.since]), [['kementan', '2026-12-11']]));
test('profiles never expose unverified party in lists, and flag it in detail', async () => {
  assert.equal((await get(`${V}/officials?q=airlangga`)).b.items[0].party, null);
  const d = (await get(`${V}/officials/airlangga-hartarto`)).b; assert.equal(d.party.status, 'pending'); assert.equal(d.assessment.criteria.length, 6); assert.equal(Object.keys(d.assessment.dimensions).length, 5);
  assert.equal((await get(`${V}/officials/tidak-ada`)).s, 404);
});
test('an official who moved is assessed where they served longest', async () => {
  const d = (await get(`${V}/officials/sugiono?period=uji`)).b; assert.equal(d.assessment.assessed_post.id, 'Menteri Luar Negeri');
  assert.equal((await get(`${V}/officials/yusuf-jauhari?period=2025`)).b.assessment.tenure_days, 0);
});
test('scores are identical in both report languages', async () => {
  const p = async (l) => (await get(`${V}/reports/scores.csv?dataset=sample&lang=${l}`)).b.toString().replace(/^\ufeff/, '').trim().split('\r\n').slice(1).map((r) => r.match(/\d+\.\d+|\b\d{2,3}\b/g).join());
  assert.deepEqual(await p('id'), await p('en'));
});
test('PDF and Excel reports open', async () => {
  for (const u of ['official/tokoh-contoh-a.pdf?lang=id', 'official/bahlil-lahadalia.pdf?lang=en', 'cabinet.pdf?dataset=sample&lang=en', 'cabinet.pdf?lang=id']) { const r = await get(`${V}/reports/${u}`); assert.equal(r.s, 200, u); assert.equal(r.b.subarray(0, 5).toString(), '%PDF-'); }
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load((await get(`${V}/reports/scores.xlsx?lang=en`)).b); assert.equal(wb.worksheets[0].rowCount, 124);
});

test('authentication, roles and CSRF', async () => {
  assert.equal((await get(`${A}/summary`)).s, 401);
  assert.equal((await post(`${A}/auth/login`, { email: 'admin@uji.test', password: 'salah-salah-salah' })).s, 401);
  assert.match(S.admin.raw, /HttpOnly/); assert.match(S.admin.raw, /SameSite=Strict/);
  assert.equal((await send('POST', `${A}/values`, {}, 'analyst', { 'x-csrf-token': 'x' })).b.error, 'bad_csrf');
  assert.equal((await post(`${A}/users`, {}, 'analyst')).s, 403);
  assert.equal((await post(`${A}/review/values`, { decision: 'verified', ids: [1] }, 'analyst')).s, 403);
  assert.equal((await post(`${A}/values`, {}, 'verifier')).s, 403);
  assert.equal((await send('PATCH', `${A}/users/${(await one("SELECT id FROM users WHERE role='admin'")).id}`, { active: false }, 'admin')).b.error, 'last_admin');
});

test('full path: evidence, verification, calculation, approval, publication', async () => {
  const period = id('periods', 'code', 'uji'), inst = id('institutions', 'code', 'kemenkes'), oid = id('officials', 'slug', 'budi-gunadi-sadikin');
  const ids = [];
  for (const i of S.look.indicators.filter((x) => x.scheme === 'core')) {
    const b = { period_id: period, institution_id: inst, indicator_id: i.id, scope: 'head', source: src };
    Object.assign(b, i.method === 'scale' ? { actual: 4 } : i.code === 'B1' ? { actual: 97 } : i.code === 'S3' ? { baseline: 5, target: 0, actual: 1 } : i.method === 'lower' || i.code === 'O1' ? { baseline: 40, target: 20, actual: 24 } : { target: 100, actual: 85 });
    const r = await post(`${A}/values`, b, 'analyst'); assert.equal(r.s, 200, JSON.stringify(r.b)); assert.equal(r.b.status, 'pending'); ids.push(r.b.id);
  }
  assert.equal((await get(`${V}/officials/budi-gunadi-sadikin?period=uji`)).b.assessment.completeness, 0, 'pending evidence does not count');
  assert.equal((await post(`${A}/review/values`, { decision: 'verified', ids }, 'verifier')).b.count, 24);
  let pub = (await get(`${V}/officials/budi-gunadi-sadikin?period=uji`)).b.assessment;
  assert.equal(pub.completeness, 100); assert.equal(pub.overall, null, 'no score before approval'); assert.equal(pub.reasons[0].code, 'awaiting_approval');
  assert.equal((await get(`${V}/officials/dante-saksono-harbuwono?period=uji`)).b.assessment.completeness, 0, 'head-only evidence is not given to deputies');
  assert.equal((await post(`${A}/assessments/compute`, { period_id: period, official_ids: [oid] }, 'analyst')).b.created, 1);
  const draft = (await get(`${A}/assessments?period_id=${period}`, 'analyst')).b.find((x) => x.slug === 'budi-gunadi-sadikin');
  assert.equal((await post(`${A}/assessments/${draft.id}/publish`, {}, 'verifier')).b.error, 'wrong_state');
  await post(`${A}/assessments/${draft.id}/submit`, {}, 'analyst');
  assert.equal((await post(`${A}/assessments/${draft.id}/approve`, {}, 'analyst')).s, 403);
  assert.equal((await post(`${A}/assessments/${draft.id}/approve`, {}, 'verifier')).b.status, 'approved');
  assert.equal((await post(`${A}/assessments/${draft.id}/publish`, {}, 'verifier')).b.status, 'published');
  pub = (await get(`${V}/officials/budi-gunadi-sadikin?period=uji`)).b;
  // policy 85, outcome .35*80+.65*85=83.25, budget .35*100+.30*85+.20*80+.15*85=89.25, reform 85, accountability .3*100+.7*85=89.5, alignment .8*85+.2*80=84
  assert.equal(pub.assessment.overall, round(0.25 * 85 + 0.25 * 83.25 + 0.15 * 89.25 + 0.15 * 85 + 0.1 * 89.5 + 0.1 * 84));
  assert.equal(pub.assessment.classification, 'strong'); assert.equal(pub.history.length, 1); assert.ok(pub.assessment.criteria[0].indicators[0].evidence.source.url);
  assert.equal((await get(`${V}/overview?period=uji`)).b.scored, 1);

  await post(`${A}/review/values`, { decision: 'rejected', ids: [ids[0]], note: 'Sumber salah' }, 'verifier');
  assert.ok((await get(`${A}/notifications`, 'admin')).b.some((n) => n.key === 'evidence_withdrawn'));
  assert.equal((await post(`${A}/assessments/compute`, { period_id: period, official_ids: [oid] }, 'analyst')).b.created, 1, 'a new revision, the published one stays');
  assert.equal((await get(`${V}/officials/budi-gunadi-sadikin?period=uji`)).b.assessment.revision, 1);
});
const round = (n) => Math.round((n + 1e-9) * 100) / 100;

test('one person cannot enter and verify the same evidence', async () => {
  const r = await post(`${A}/values`, { period_id: id('periods', 'code', '2025'), institution_id: id('institutions', 'code', 'bps'), indicator_id: id('indicators', 'code', 'B2'), actual: 90, target: 95, source: src }, 'admin');
  assert.equal((await post(`${A}/review/values`, { decision: 'verified', ids: [r.b.id] }, 'admin')).b.error, 'four_eyes');
  assert.equal((await post(`${A}/review/values`, { decision: 'verified', ids: [r.b.id] }, 'verifier')).s, 200);
  const dup = await post(`${A}/values`, { period_id: id('periods', 'code', '2025'), institution_id: id('institutions', 'code', 'bps'), indicator_id: id('indicators', 'code', 'B2'), actual: 99, target: 95, source: src }, 'admin');
  assert.equal((await post(`${A}/review/values`, { decision: 'verified', ids: [dup.b.id] }, 'verifier')).b.error, 'value_exists');
});
test('entries without a source or with a bad link are refused', async () => {
  const b = { period_id: id('periods', 'code', 'uji'), institution_id: id('institutions', 'code', 'bps'), indicator_id: id('indicators', 'code', 'B2'), actual: 90 };
  assert.equal((await post(`${A}/values`, b, 'analyst')).b.error, 'required');
  assert.equal((await post(`${A}/values`, { ...b, source: { title: 'x', url: 'javascript:alert(1)' } }, 'analyst')).b.error, 'bad_url');
});

test('wealth, education and party never change a score', async () => {
  const before = (await get(`${V}/officials/budi-gunadi-sadikin`)).b.assessment.overall, oid = id('officials', 'slug', 'budi-gunadi-sadikin');
  const l = await post(`${A}/lhkpn`, { official_id: oid, report_year: 2025, total_assets: 1e12, liabilities: 5, source: src }, 'analyst');
  const e = await post(`${A}/facts`, { official_id: oid, kind: 'education', title_id: 'Doktor', title_en: 'Doctorate', source: src }, 'analyst');
  const pend = (await get(`${V}/officials/budi-gunadi-sadikin`)).b.facts; assert.ok(pend.length > 0 && pend.every((x) => x.status === 'pending'), 'unverified facts are shown only with their status');
  assert.equal((await send('PATCH', `${A}/settings`, { show_pending: false }, 'admin')).s, 200); assert.equal((await get(`${V}/officials/budi-gunadi-sadikin`)).b.facts.length, 0, 'and can be switched off'); await send('PATCH', `${A}/settings`, { show_pending: true }, 'admin');
  await post(`${A}/review/lhkpn`, { decision: 'verified', ids: [l.b.id] }, 'verifier'); await post(`${A}/review/facts`, { decision: 'verified', ids: [e.b.id] }, 'verifier');
  const d = (await get(`${V}/officials/budi-gunadi-sadikin`)).b; assert.equal(d.lhkpn[0].net_wealth, 1e12 - 5); assert.equal(d.facts.filter((x) => x.status === 'verified').length, 1); assert.equal(d.assessment.overall, before);
});

test('researched data loads once, stays unverified and is always labeled', async () => {
  assert.equal(await enrich(() => {}), false, 'second run does nothing');
  const n = await one("SELECT (SELECT count(*) FROM lhkpn l JOIN officials o ON o.id=l.official_id WHERE o.dataset='official' AND l.net_reported IS NOT NULL) l, (SELECT count(*) FROM lhkpn WHERE source_id IS NULL) ns, (SELECT count(*) FROM officials WHERE dataset='official' AND bio_id IS NULL) nb, (SELECT count(*) FROM indicator_values v JOIN periods p ON p.id=v.period_id WHERE p.dataset='official' AND v.origin='seed' AND v.status<>'pending') vp"); assert.deepEqual([+n.l, +n.ns, +n.nb, +n.vp], [144, 0, 0, 0]);
  const d = (await get(`${V}/officials/meutya-viada-hafid`)).b;
  assert.equal(d.lhkpn[0].status, 'pending'); assert.ok(d.lhkpn[0].net_wealth > 0 && d.lhkpn[0].source.url); assert.equal(d.bio.status, 'pending');
  const names = (await get(`${V}/officials`)).b.items.map((x) => x.full_name); assert.ok(names.includes('Ariyo Windutomo') && names.includes('Syahganda Nainggolan') && !names.includes('Listyo Sigit Prabowo') && !names.includes('Muhammad Qodari'));
});
test('proxy scores follow the published thresholds, belong to the institution and can be switched off', async () => {
  const d = (await get(`${V}/officials/meutya-viada-hafid`)).b, a = d.assessment, K = await import('../data/critical.js');
  const line = (ps, x) => { for (let i = 1; i < ps.length; i++) if (x <= ps[i][0]) return ps[i - 1][1] + (ps[i][1] - ps[i - 1][1]) * (x - ps[i - 1][0]) / (ps[i][0] - ps[i - 1][0]); return 100; }, v = (k, x) => line(K.rules[k][2].points, x);
  // Komdigi: SPI 70.26 is Vulnerable, Ombudsman highest quality, SAKIP B, IPP A, WTP, not in the Not Informative list
  const spi = 60 * (70.26 - 50) / 23, want = 0.25 * (0.45 * spi + 0.15 * v('X1', 73.8) + 0.1 * v('X2', 78.88) + 0.3 * 62) + 0.25 * (0.3 * 90 + 0.25 * 84 + 0.3 * v('X3', 86.95) + 0.15 * v('X4', 98.63)) + 0.15 * (0.6 * v('X5', 83.64) + 0.4 * v('X6', 86.27)) + 0.15 * (0.5 * v('X7', 74.68) + 0.5 * (90 + 10 * (4.75 - 4.2) / 0.8)) + 0.1 * (0.3 * 75 + 0.3 * 75 + 0.4 * v('X10', 83.99)) + 0.1 * (0.6 * v('X13', 67.03) + 0.25 * v('X11', 83.48) + 0.15 * v('X12', 71.5));
  assert.equal(a.overall, round(want)); assert.equal(a.provisional, true); assert.equal(a.published, false); assert.equal(a.institution.code, 'komdigi'); assert.match(a.explanation.id, /bukan kinerja pribadi/); assert.doesNotMatch(a.explanation.id, /sementara|verifikasi/);
  assert.ok(a.criteria.every((c) => c.indicators.every((i) => i.evidence.source.url && i.evidence.status === 'pending')));
  assert.equal((await get(`${V}/officials/nezar-patria`)).b.assessment.overall, a.overall, 'same institution, same score');
  assert.ok(d.notes.some((n) => /Rentan/.test(n.text_id)) && d.notes.every((n) => n.source.url && n.status === 'pending'));
  const late = (await get(`${V}/officials/ariyo-windutomo`)).b.assessment; assert.equal(late.carried, 'before'); assert.equal(late.basis.kind, 'reference'); assert.match(late.explanation.id, /4 November 2026/); assert.equal(late.overall, 79.99, 'borrowed figures cannot reach Strong'); assert.equal(late.capped.why, 'borrowed'); assert.match(late.explanation.id, /belum pernah disurvei sendiri/);
  await send('PATCH', `${A}/settings`, { show_provisional: false }, 'admin'); assert.equal((await get(`${V}/overview`)).b.scored, 0); assert.equal((await get(`${V}/officials/meutya-viada-hafid`)).b.assessment.overall, null); await send('PATCH', `${A}/settings`, { show_provisional: true }, 'admin');
  assert.doesNotMatch((await get(`${V}/reports/scores.csv?lang=id`)).b.toString(), /Sementara|Verifikasi/);
});
test('proxy scores use the whole scale and one rule for every institution', async () => {
  const items = (await get(`${V}/officials`)).b.items, by = Object.groupBy(items, (x) => x.assessment.classification);
  assert.ok(!by.outstanding && by.strong.length < items.length * 0.2 && by.below.length + by.poor.length > items.length * 0.4);
  const K = await import('../data/critical.js'), X = await import('../data/proxy.js');
  for (const x of items) { const m = X.spi_.get(X.stand[x.institution]?.[0] ?? x.institution); if (m.index < K.LOW_SPI) assert.ok(x.assessment.overall < 70, `${x.institution} is Vulnerable`); if (X.stand[x.institution]) assert.ok(x.assessment.overall < 80); }
  for (const [, , p] of Object.values(K.rules)) if (p.points) for (let i = 1; i < p.points.length; i++) assert.ok(p.points[i][0] > p.points[i - 1][0] && p.points[i][1] > p.points[i - 1][1], 'more is never worse');
});
test('two posts: the one held during the period is assessed, and every institution keeps its own score', async () => {
  const b = (await get(`${V}/officials/bahlil-lahadalia`)).b; assert.equal(b.assessment.institution.code, 'esdm'); assert.equal(b.assessment.carried, null); assert.ok(!('inst' in b.assessment));
  const xs = (await get(`${V}/institutions?period=2025`)).b; assert.equal(xs.filter((x) => x.assessment?.overall > 0).length, 66);
  const by = new Map(xs.map((x) => [x.code, x.assessment.overall])); for (const o of (await get(`${V}/officials`)).b.items) assert.equal(o.assessment.overall, by.get(o.assessment.institution), o.full_name);
});
test('three years on one scheme, each read against its own results', async () => {
  const Y = await import('../data/years.js'), m = (await get(`${V}/meta`)).b; assert.equal(m.current_period, '2025'); assert.deepEqual(m.periods.map((p) => p.code).filter((c) => c !== 'uji'), ['2026', '2025', '2024']); assert.ok(m.periods[0].note_id && m.periods.at(-1).note_en);
  const line = (ps, x) => { for (let i = 1; i < ps.length; i++) if (x <= ps[i][0]) return ps[i - 1][1] + (ps[i][1] - ps[i - 1][1]) * (x - ps[i - 1][0]) / (ps[i][0] - ps[i - 1][0]); return 100; }, v = (k, x) => line(Y.points24[k], x);
  // Ministry of Trade 2024: SPI 74.34 is Alert, SAKIP BB, Ombudsman 75.37, IPP A, SPBE 4.22, no disclosure result
  const a = (await get(`${V}/officials/budi-santoso?period=2024`)).b.assessment, want = 0.25 * (0.45 * (60 + 15 * 1.34 / 5) + 0.15 * v('X1', 78.64) + 0.1 * v('X2', 84.95) + 0.3 * 74) + 0.25 * (0.3 * 65 + 0.25 * 84 + 0.3 * v('X3', 83.23) + 0.15 * v('X4', 96.75)) + 0.15 * (0.6 * v('X5', 75.7) + 0.4 * v('X6', 66.16)) + 0.15 * (0.5 * v('X7', 72.22) + 0.5 * (90 + 10 * 0.02 / 0.8)) + 0.1 * (0.3 * 75 + 0.4 * v('X10', 85.94)) / 0.7 + 0.1 * (0.6 * v('X13', 76.5) + 0.25 * v('X11', 83.56) + 0.15 * v('X12', 80.01));
  assert.equal(a.overall, round(want)); assert.equal(a.completeness, 97);
  for (const y of ['2024', '2025', '2026']) {
    const o = (await get(`${V}/overview?period=${y}`)).b, t = o.trend.find((x) => x.code === y); assert.equal(o.scored, 123); assert.equal(t.institutions, 66); assert.equal(Object.values(t.by_classification).reduce((x, n) => x + n), 66); assert.equal(o.trend.length, 3);
    assert.ok(((t.by_classification.below ?? 0) + (t.by_classification.poor ?? 0)) / 66 > 0.4 && !t.by_classification.outstanding);
  }
  const d = (await get(`${V}/officials/budi-santoso?period=2026`)).b, by = new Map(d.assessment.criteria.flatMap((c) => c.indicators).map((i) => [i.code, i.evidence?.data_year ?? null])); assert.deepEqual([by.get('X17'), by.get('X0'), by.get('X8'), by.get('X15')], [2026, 2025, 2024, null]);
  assert.deepEqual(d.history.map((h) => h.code), ['2024', '2025', '2026']); assert.equal(d.history[2].overall, d.assessment.overall);
});
test('institutions carry aspect scores and sourced staff numbers for the comparison page', async () => {
  const xs = (await get(`${V}/institutions?period=2025`)).b, k = xs.find((x) => x.code === 'kemenkeu'), withStaff = xs.filter((x) => x.staff?.count);
  assert.equal(Object.keys(k.assessment.criteria).length, 6); assert.equal(k.staff.count, 77826); assert.equal(k.staff.as_of, '2025-04-11');
  assert.equal(withStaff.length, 56); assert.ok(xs.every((x) => x.staff && (x.staff.count || x.staff.note_id))); assert.ok(withStaff.every((x) => x.staff.count > 0 && /^https:/.test(x.staff.source.url)));
  const o = (await get(`${V}/overview?period=2025`)).b.criteria.find((c) => c.code === 'accountability'), v = xs.map((x) => x.assessment.criteria.accountability).sort((a, b) => a - b);
  assert.ok(Math.abs(o.median - (v[32] + v[33]) / 2) < 0.011); // one count per institution, the same median everywhere
  const snap = (await get(`${V}/snapshot`)).b; assert.equal(snap.institutions.length, 66);
});

test('institutions are grouped by coordinating ministry', async () => {
  const xs = (await get(`${V}/institutions`)).b, g = Object.groupBy(xs, (x) => x.sector); assert.deepEqual(Object.keys(g).sort(), ['ekonomi', 'hilirisasi', 'hukum', 'infra', 'lainnya', 'pangan', 'pm', 'pmk', 'polkam']);
  for (const [k, v] of Object.entries(g)) assert.equal(v.filter((x) => x.kind === 'coordinating').length, k === 'lainnya' ? 0 : 1, k); assert.ok(g.hilirisasi.some((x) => x.code === 'esdm') && g.lainnya.some((x) => x.code === 'kemenkeu'));
});
test('public texts: serial comma, no waiting labels, no AI section', async () => {
  const fs = await import('node:fs'), dir = new URL('../../shared/i18n/', import.meta.url), en = JSON.parse(fs.readFileSync(new URL('en.json', dir))), id_ = JSON.parse(fs.readFileSync(new URL('id.json', dir)));
  const { oxford } = await import('../data/oxford.js'), stored = JSON.stringify((await pool.query('SELECT i.name_en a, x.title_en b FROM institutions i LEFT JOIN appointments x ON x.institution_id=i.id')).rows); for (const [a] of oxford) assert.ok(!stored.includes(a), a);
  for (const [k, v] of Object.entries(en)) assert.doesNotMatch(v, /\b\w+, [\w-]+ (and|or) [\w-]+\.?$/, k);
  for (const d of [en, id_]) for (const [k, v] of Object.entries(d)) assert.doesNotMatch(v, /awaiting verification|menunggu verifikasi|provisional|nilai sementara|photo not yet available|foto terverifikasi belum|read-only|baca saja/i, k);
  assert.ok(!('met.ai' in en));
});
test('every serving institution has a credited logo', async () => {
  const xs = (await get(`${V}/institutions`)).b; assert.equal(xs.length, 66);
  for (const x of xs) { assert.match(x.emblem.credit, /Wikimedia Commons/); assert.match(x.emblem.source_url, /^https:\/\/commons\.wikimedia\.org\//); }
  const r = await get(xs[0].emblem.url); assert.equal(r.s, 200); assert.equal(r.b.subarray(8, 12).toString(), 'WEBP');
});
test('Wikimedia import needs a person, a free license and keeps the credit', async () => {
  const jpg = await sharp({ create: { width: 700, height: 900, channels: 3, background: '#557' } }).jpeg().toBuffer(), svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#123"/></svg>');
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'), base = `http://127.0.0.1:${srv.address().port}`;
    if (u.pathname.startsWith('/img/')) return res.end(u.pathname.endsWith('.svg') ? svg : jpg);
    const t = u.searchParams.get('titles').split('|'); res.setHeader('content-type', 'application/json');
    if (u.searchParams.get('prop') === 'pageimages') return res.end(JSON.stringify({ query: { pages: t.map((x) => (/Budi Gunadi|Keuangan|Fadli/.test(x) ? { title: x, pageimage: /Keuangan/.test(x) ? 'Seal.svg' : /Fadli/.test(x) ? 'Local.jpg' : 'Budi_Gunadi.jpg' } : { title: x })) } }));
    res.end(JSON.stringify({ query: { normalized: t.map((x) => ({ from: x, to: x.replace('File:', 'Berkas:').replace(/_/g, ' ') })), pages: t.map((x) => ({ title: x.replace('File:', 'Berkas:').replace(/_/g, ' '), imagerepository: /Local/.test(x) ? 'local' : 'shared', imageinfo: [{ url: `${base}/img/${x.replace('File:', '')}`, descriptionurl: `https://commons.wikimedia.org/wiki/${x}`, width: 700, height: 900, mime: 'image/jpeg', extmetadata: { LicenseShortName: { value: /Local/.test(x) ? 'Fair use' : 'CC BY-SA 4.0' }, Artist: { value: '<a href="#">Kementerian Uji</a>' } } }] })) } }));
  }).listen(0); await new Promise((r) => srv.on('listening', r));
  Object.assign(config, { wikimediaApi: `http://127.0.0.1:${srv.address().port}/w/api.php`, wikimediaTest: true });
  try {
    const miss = (await get(`${A}/wikimedia/missing?kind=photo`, 'analyst')).b; assert.ok(miss.length >= 122);
    const r = (await post(`${A}/wikimedia/search`, { kind: 'photo', ids: miss.map((x) => x.id) }, 'analyst')).b, hit = r.find((x) => /Budi Gunadi/.test(x.name)), local = r.find((x) => /Fadli/.test(x.name));
    assert.equal(hit.hit.free, true); assert.equal(local.hit.free, false); assert.equal(r.find((x) => /Airlangga/.test(x.name)).hit, null);
    assert.equal((await post(`${A}/wikimedia/import`, { kind: 'photo', id: hit.id, file: hit.hit.file }, 'analyst')).b.error, 'photo_confirmation_required');
    assert.equal((await post(`${A}/wikimedia/import`, { kind: 'photo', id: local.id, file: local.hit.file, confirmed: true }, 'analyst')).b.error, 'license_not_free');
    assert.equal((await post(`${A}/wikimedia/import`, { kind: 'photo', id: hit.id, file: hit.hit.file, confirmed: true }, 'verifier')).s, 403);
    assert.equal((await post(`${A}/wikimedia/import`, { kind: 'photo', id: hit.id, file: hit.hit.file, confirmed: true }, 'analyst')).s, 200);
    const o = (await get(`${V}/officials/budi-gunadi-sadikin`)).b; assert.equal(o.photo.credit, 'Kementerian Uji, CC BY-SA 4.0, Wikimedia Commons'); assert.equal(o.photo.verified, false); assert.match(o.photo.source_url, /^https:\/\/commons/);
    await pool.query("UPDATE institutions SET emblem_asset_id=NULL WHERE code='kemenkeu'"); const em = (await post(`${A}/wikimedia/search`, { kind: 'emblem', ids: [id('institutions', 'code', 'kemenkeu')] }, 'analyst')).b[0]; assert.equal((await post(`${A}/wikimedia/import`, { kind: 'emblem', id: em.id, file: em.hit.file, confirmed: true }, 'analyst')).s, 200);
    const e = (await get(`${V}/officials/suahasil-nazara`)).b.appointments[0]; assert.deepEqual((await get(e.emblem.url)).b, svg, 'logos are stored byte for byte');
    assert.equal((await post(`${A}/wikimedia/import`, { kind: 'logo', file: 'Seal.svg', confirmed: true }, 'analyst')).s, 403);
  } finally { srv.close(); Object.assign(config, { wikimediaApi: 'https://id.wikipedia.org/w/api.php', wikimediaTest: false }); }
});
test('titles follow Indonesian title case', async () => {
  const { titleCase } = await import('../../shared/i18n/titlecase.mjs');
  assert.equal(titleCase('kinerja di bawah ekspektasi dan rata-rata nilai LHKPN untuk menteri', 'id'), 'Kinerja di Bawah Ekspektasi dan Rata-Rata Nilai LHKPN untuk Menteri'); assert.equal(titleCase('di luar jawa', 'id'), 'Di Luar Jawa'); assert.equal(titleCase('di atas median', 'id'), 'Di Atas Median'); assert.equal(titleCase('opini BPK atas laporan', 'id'), 'Opini BPK atas Laporan'); assert.equal(titleCase('officials in office', 'en'), 'Officials in Office');
});

test('photos are normalized to one format and need a source', async () => {
  const oid = id('officials', 'slug', 'airlangga-hartarto'), img = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#888' } }).png().toBuffer();
  const f = { source_url: 'https://contoh.go.id/foto', genuine: 'true', focus_x: '0.5', focus_y: '0' };
  assert.equal((await upload(`${A}/officials/${oid}/photo`, img, 'a.png', { ...f, source_url: '' }, 'analyst')).b.error, 'required');
  assert.equal((await upload(`${A}/officials/${oid}/photo`, img, 'a.png', { ...f, genuine: 'false' }, 'analyst')).b.error, 'photo_confirmation_required');
  assert.equal((await upload(`${A}/officials/${oid}/photo`, await sharp(img).resize(100).toBuffer(), 'a.png', f, 'analyst')).b.error, 'photo_too_small');
  assert.equal((await upload(`${A}/officials/${oid}/photo`, Buffer.from('bukan gambar'), 'a.png', f, 'analyst')).b.error, 'unreadable_image');
  const r = await upload(`${A}/officials/${oid}/photo`, img, 'a.png', f, 'analyst'); assert.equal(r.s, 200, JSON.stringify(r.b));
  const m = await sharp((await get(`${V}/photos/${r.b.photo_asset_id}`)).b).metadata(); assert.deepEqual([m.width, m.height, m.format], [800, 1000, 'jpeg']);
  assert.equal((await get(`${V}/officials/airlangga-hartarto`)).b.photo.verified, false);
  assert.equal((await post(`${A}/officials/${oid}/photo/verify`, {}, 'verifier')).s, 200);
  assert.equal((await upload(`${A}/officials/${id('officials', 'slug', 'tokoh-contoh-a')}/photo`, img, 'a.png', f, 'analyst')).b.error, 'sample_photo_blocked');
});
test('logo is stored byte for byte and sandboxed', async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><rect width="300" height="100" fill="#123456"/></svg>');
  assert.equal((await upload(`${A}/settings/logo`, svg, 'kl.svg', {}, 'analyst')).s, 403);
  const r = await upload(`${A}/settings/logo`, svg, 'kl.svg', {}, 'admin'); assert.deepEqual([r.b.width, r.b.height], [300, 100]);
  const g = await get(`${V}/brand/logo`); assert.ok(g.b.equals(svg)); assert.match(g.h['content-security-policy'], /sandbox/);
  assert.ok((await get(`${V}/meta`)).b.logo); assert.equal((await get(`${V}/reports/cabinet.pdf`)).s, 200);
});

test('Excel import checks every row and writes all or nothing', async () => {
  const tpl = await get(`${A}/import/template.xlsx`, 'analyst'); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(tpl.b);
  const ws = wb.getWorksheet('values'), row = (o) => ws.addRow(ws.getRow(1).values.slice(1).map((h) => o[h] ?? null));
  const good = { period: 'uji', institution: 'bps', indicator: 'B2', target: 95, actual: '93,4', source_title: 'IKPA', source_date: '2026-11-01' };
  row(good); row({ ...good, indicator: 'XX', actual: 'abc' });
  let r = await upload(`${A}/import`, Buffer.from(await wb.xlsx.writeBuffer()), 'data.xlsx', { commit: 'true' }, 'analyst');
  assert.equal(r.b.ok, false); assert.deepEqual(r.b.errors.map((e) => [e.row, e.column, e.code]), [[3, 'indicator', 'unknown_value'], [3, 'actual', 'not_a_number']]);
  const n = async () => (await one("SELECT count(*) n FROM indicator_values WHERE origin='import'")).n; assert.equal(await n(), 0);
  ws.spliceRows(3, 1); const buf = Buffer.from(await wb.xlsx.writeBuffer());
  r = await upload(`${A}/import`, buf, 'data.xlsx', { commit: 'false' }, 'analyst'); assert.ok(r.b.ok && !r.b.committed); assert.equal(await n(), 0);
  r = await upload(`${A}/import`, buf, 'data.xlsx', { commit: 'true' }, 'analyst'); assert.ok(r.b.committed); assert.equal(await n(), 1);
  assert.equal((await one("SELECT actual, status FROM indicator_values WHERE origin='import'")).actual, 93.4);
});
test('CSV import with semicolons, and LHKPN totals must add up', async () => {
  const csv = (t) => Buffer.from(`\ufeffofficial_slug;report_year;land_buildings;vehicles;other_movable;securities;cash;other_assets;total_assets;liabilities;source_title\nfadli-zon;2025;1.000.000;0;0;0;500.000;0;${t};0;e-LHKPN\n`);
  assert.equal((await upload(`${A}/import`, csv('2.000.000'), 'l.csv', { type: 'lhkpn', commit: 'true' }, 'analyst')).b.errors[0].code, 'sum_mismatch');
  assert.ok((await upload(`${A}/import`, csv('1.500.000'), 'l.csv', { type: 'lhkpn', commit: 'true' }, 'analyst')).b.committed);
});

const pdf = (pages) => new Promise((ok) => { const d = new PDFDocument(), c = []; d.on('data', (x) => c.push(x)); d.on('end', () => ok(Buffer.concat(c))); pages.forEach((p, i) => { if (i) d.addPage(); p.forEach((l) => d.text(l)); }); d.end(); });
test('document to evidence, with the built-in extractor', async () => {
  const file = await pdf([['Laporan Kinerja Kementerian Sosial 2025', 'Nilai IKPA target 95,00 realisasi 94,10'], ['BPK memberikan opini Wajar Tanpa Pengecualian.']]);
  const d = await upload(`${A}/documents`, file, 'lkj.pdf', {}, 'analyst'); assert.equal(d.b.pages, 2, JSON.stringify(d.b));
  assert.equal((await upload(`${A}/documents`, file, 'lkj.pdf', {}, 'analyst')).b.error, 'document_exists');
  assert.equal((await upload(`${A}/documents`, Buffer.from('MZ'), 'a.exe', {}, 'analyst')).b.error, 'unsupported_file_type');
  const a = await post(`${A}/documents/${d.b.id}/analyze`, { institution_id: id('institutions', 'code', 'kemensos'), period_id: id('periods', 'code', '2025') }, 'analyst'); assert.equal(a.b.engine, 'rules');
  const items = (await get(`${A}/ai-items?document_id=${d.b.id}`, 'analyst')).b, ikpa = items.find((i) => i.payload.indicator_code === 'B2'); assert.equal(ikpa.page, 1); assert.ok(ikpa.quote_verified);
  const acc = await post(`${A}/ai-items/${ikpa.id}`, { decision: 'verified' }, 'analyst'); const v = await one('SELECT * FROM indicator_values WHERE id=$1', [acc.b.created.id]);
  assert.deepEqual([v.status, v.origin, v.actual, v.page, v.ai_item_id], ['pending', 'ai', 94.1, 1, ikpa.id]);
  assert.equal((await post(`${A}/ai-items/${ikpa.id}`, { decision: 'verified' }, 'analyst')).b.error, 'already_reviewed');
  S.doc = d.b.id;
});
test('Claude path against a stand-in API: grounded items kept, invented ones dropped', async () => {
  let seen; const srv = http.createServer((rq, rs) => { let s = ''; rq.on('data', (c) => { s += c; }); rq.on('end', () => { seen = { body: JSON.parse(s), h: rq.headers, url: rq.url }; const tool = seen.body.tools[0].name;
    const input = tool === 'record_items' ? { items: [{ kind: 'indicator', indicator_code: 'B2', actual: 94.1, target: 95, text_id: 'IKPA 94,1', text_en: 'IKPA 94.1', page: 1, quote: 'Nilai IKPA target 95,00 realisasi 94,10' }, { kind: 'indicator', indicator_code: 'G1', actual: 99, text_id: 'RB 99', text_en: 'RB 99', page: 1, quote: 'Indeks RB 99' }] } : { id: 'Nilai 10', en: 'Score 10' };
    rs.setHeader('content-type', 'application/json'); rs.end(JSON.stringify({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: tool, input }] })); }); });
  await new Promise((r) => srv.listen(0, r)); Object.assign(config.ai, { key: 'uji', baseUrl: `http://127.0.0.1:${srv.address().port}` });
  try {
    const r = await post(`${A}/documents/${S.doc}/analyze`, { institution_id: id('institutions', 'code', 'kemensos'), period_id: id('periods', 'code', 'uji') }, 'analyst');
    assert.equal(r.b.engine, 'claude'); assert.equal(r.b.discarded, 1); assert.equal(seen.url, '/v1/messages'); assert.equal(seen.h['x-api-key'], 'uji'); assert.equal(seen.body.model, config.ai.model);
    await post(`${A}/assessments/compute`, { period_id: id('periods', 'code', 'uji') }, 'analyst'); const dr = (await get(`${A}/assessments?period_id=${id('periods', 'code', 'uji')}`, 'analyst')).b.find((x) => x.status === 'draft');
    assert.equal((await post(`${A}/assessments/${dr.id}/polish`, {}, 'analyst')).b.error, 'ai_changed_figures');
  } finally { config.ai.key = ''; srv.close(); }
});

test('reshuffle fills the vacancy, opens another and moves the leaver to the archive', async () => {
  const off = (await get(`${A}/officials`, 'admin')).b, ap = (s) => off.find((o) => o.slug === s).appointments.find((x) => !x.end_date);
  const base = { event_date: '2026-12-24', title_id: 'Perombakan uji', title_en: 'Test reshuffle', decree: 'Keppres uji', source: src };
  const seat = { type: 'appoint', full_name: 'Pejabat Uji', institution_id: id('institutions', 'code', 'kemenkop'), category: 'minister', title_id: 'Menteri Koperasi', title_en: 'Minister of Cooperatives' };
  assert.equal((await post(`${A}/reshuffles`, { ...base, moves: [seat] }, 'analyst')).b.error, 'seat_taken');
  const r = await post(`${A}/reshuffles`, { ...base, moves: [{ type: 'end', appointment_id: ap('sudaryono').id, reason_id: 'Pindah' }, { type: 'appoint', official_id: id('officials', 'slug', 'sudaryono'), institution_id: id('institutions', 'code', 'kementan'), category: 'minister', title_id: 'Menteri Pertanian', title_en: 'Minister of Agriculture' }, { type: 'end', appointment_id: ap('fadli-zon').id }] }, 'analyst');
  assert.equal(r.s, 200, JSON.stringify(r.b));
  const o = (await get(`${V}/overview`)).b; assert.deepEqual(o.vacancies.map((v) => v.institution).sort(), ['bgn', 'kemenbud']); assert.equal(o.total, 122);
  assert.equal((await get(`${V}/officials/sudaryono`)).b.appointments[0].title_id, 'Menteri Pertanian');
  assert.ok((await get(`${V}/officials?status=former`)).b.items.some((x) => x.slug === 'fadli-zon'));
  assert.equal((await get(`${V}/events`)).b[0].title_en, 'Test reshuffle');
});
test('former members get no new assessment', async () => {
  await post(`${A}/assessments/compute`, { period_id: id('periods', 'code', 'uji') }, 'analyst');
  const n = (await one("SELECT count(*) n FROM assessments a WHERE NOT EXISTS (SELECT 1 FROM appointments x WHERE x.official_id=a.official_id AND x.end_date IS NULL) AND a.created_at > now() - interval '5 seconds' AND a.status='draft' AND a.official_id IN (SELECT id FROM officials WHERE slug IN ('andi-amran-sulaiman','agus-gumiwang-kartasasmita'))")).n;
  assert.equal(n, 0);
});
test('closed periods are locked', async () => {
  const p = id('periods', 'code', '2025'); await send('PATCH', `${A}/periods/${p}`, { status: 'closed' }, 'admin');
  assert.equal((await post(`${A}/assessments/compute`, { period_id: p }, 'analyst')).b.error, 'period_closed');
  assert.equal((await post(`${A}/values`, { period_id: p, institution_id: 1, indicator_id: 1, actual: 1, source: src }, 'analyst')).b.error, 'period_closed');
});
test('audit trail is complete, chained and cannot be edited', async () => {
  const r = (await get(`${A}/audit/verify`, 'admin')).b; assert.ok(r.ok); assert.ok(r.checked > 40);
  await assert.rejects(q("UPDATE audit_log SET action='x'"), /append only/); await assert.rejects(q('DELETE FROM audit_log'), /append only/); await assert.rejects(q('TRUNCATE audit_log'), /append only/);
  const log = JSON.stringify((await get(`${A}/audit`, 'admin')).b); assert.ok(!log.includes('password_hash') && !log.includes(PW));
  await pool.query('ALTER TABLE audit_log DISABLE TRIGGER audit_no_change'); await q("UPDATE audit_log SET user_email='palsu' WHERE id=5"); await pool.query('ALTER TABLE audit_log ENABLE TRIGGER audit_no_change');
  assert.deepEqual([(await get(`${A}/audit/verify`, 'admin')).b.ok, (await get(`${A}/audit/verify`, 'admin')).b.broken_at], [false, 5], 'tampering at database level is detected');
});
test('new users must change their password before doing anything', async () => {
  await post(`${A}/users`, { email: 'Baru@uji.test', name: 'Baru', role: 'analyst', password: 'sementara-123456' }, 'admin');
  const r = await app.inject({ method: 'POST', url: `${A}/auth/login`, payload: { email: 'baru@uji.test', password: 'sementara-123456' } }); S.baru = { cookie: r.headers['set-cookie'].split(';')[0], csrf: r.json().csrf };
  assert.equal((await get(`${A}/summary`, 'baru')).b.error, 'password_change_required');
  assert.equal((await post(`${A}/auth/password`, { current: 'sementara-123456', next: 'pendek' }, 'baru')).b.error, 'password_too_short');
  const c = await post(`${A}/auth/password`, { current: 'sementara-123456', next: 'kata-sandi-baru-9' }, 'baru'); S.baru = { cookie: c.h['set-cookie'].split(';')[0], csrf: c.b.csrf }; assert.equal((await get(`${A}/summary`, 'baru')).s, 200);
  await post(`${A}/auth/logout`, undefined, 'baru'); assert.equal((await get(`${A}/summary`, 'baru')).s, 401);
});
test('snapshot for the Android app is complete', async () => { const s = (await get(`${V}/snapshot`)).b; assert.equal(Object.keys(s.details).length, s.officials.length); assert.ok(s.meta.bands.length === 5 && s.events.length); });
