// Read model for the public API plus the evidence-to-score pipeline.
import { q, one, ApiError, notFound } from './db.js';
import { assess, overlapDays, rulesFor, BANDS, INSUFFICIENT, METHODOLOGY_VERSION } from './scoring.js';
import { explain, fmt } from './explain.js';
import { VERSION as PROXY_VERSION } from '../data/proxy.js';
import { LOW_SPI } from '../data/critical.js';

export const setting = async (key, fallback) => (await one('SELECT value FROM settings WHERE key=$1', [key]))?.value ?? fallback;
export const CATEGORY_ORDER = ['coordinating', 'minister', 'deputy', 'cabinet_level'];
const catRank = "array_position(ARRAY['coordinating','minister','cabinet_level','deputy']::post_category[], a.category)";

const versionOf = (scheme) => (scheme === 'proxy' ? PROXY_VERSION : METHODOLOGY_VERSION);
/** The rules for one scheme. Survey thresholds may differ by period, since each year is read against its own results. */
export async function frame(scheme = 'core', code = null) {
  const [rawCriteria, dimensions, rawIndicators, overrides] = await Promise.all([
    q('SELECT * FROM criteria ORDER BY position'), q('SELECT * FROM dimensions ORDER BY position'),
    q('SELECT i.* FROM indicators i JOIN criteria c ON c.code=i.criterion_code WHERE i.scheme=$1 ORDER BY c.position, length(i.code), i.code', [scheme]),
    q('SELECT * FROM institution_indicators'),
  ]);
  const criteria = rawCriteria.map(({ proxy_name_id, proxy_name_en, proxy_desc_id, proxy_desc_en, ...c }) => (scheme === 'proxy' ? { ...c, name_id: proxy_name_id, name_en: proxy_name_en, desc_id: proxy_desc_id, desc_en: proxy_desc_en } : c));
  const indicators = rawIndicators.map((i) => { const { periods, ...params } = i.params ?? {}; return { ...i, params: { ...params, ...(periods?.[code] ?? {}) } }; });
  const byInst = new Map();
  for (const o of overrides) {
    if (!byInst.has(o.institution_id)) byInst.set(o.institution_id, new Map());
    byInst.get(o.institution_id).set(o.indicator_id, o);
  }
  const forInstitution = (id) => indicators.map((i) => {
    const o = byInst.get(id)?.get(i.id);
    // Only wording, unit, and direction may change. Weight, criterion, and dimension never do.
    return o ? { ...i, name_id: o.name_id, name_en: o.name_en, unit_id: o.unit_id, unit_en: o.unit_en, method: o.method, params: o.params, source_hint: o.source_hint, adapted: true } : i;
  });
  return { scheme, criteria, dimensions, indicators, forInstitution };
}

const today = () => new Date().toISOString().slice(0, 10);

/** The post held longest inside the period decides which institution's evidence applies. */
export function assessedPost(appointments, period) {
  const end = period.end_date > today() && period.dataset === 'official' ? today() : period.end_date;
  const by = new Map();
  for (const a of appointments) {
    const days = overlapDays(a.start_date, a.end_date, period.start_date, end);
    const key = a.institution_id;
    const cur = by.get(key) ?? { days: null, post: a };
    if (days !== null) cur.days = (cur.days ?? 0) + days;
    if ((a.start_date ?? '') >= (cur.post.start_date ?? '') && days !== 0) cur.post = a;
    by.set(key, cur);
  }
  const all = [...by.values()].filter((x) => x.days === null || x.days > 0);
  all.sort((x, y) => (y.days ?? -1) - (x.days ?? -1) || Number(y.post.is_primary) - Number(x.post.is_primary));
  if (!all.length) return { post: null, days: 0 };
  const cap = overlapDays(period.start_date, null, period.start_date, end);
  return { post: all[0].post, days: all[0].days === null ? null : Math.min(all[0].days, cap) };
}

/** Proxies describe an institution, so the current post decides which one applies. */
function currentPost(list, period) {
  const open = list.filter((a) => !a.end_date), pool = open.length ? open : list;
  // Someone who holds two posts is read at the one already held in the period, not at a newer one.
  const held = (a) => Number(!a.start_date || a.start_date <= period.end_date);
  const post = [...pool].sort((x, y) => held(y) - held(x) || Number(y.is_primary) - Number(x.is_primary) || (y.start_date ?? '').localeCompare(x.start_date ?? ''))[0] ?? null;
  if (!post) return { post: null, days: 0, carried: null };
  const s = post.start_date;
  return { post, days: overlapDays(s, post.end_date, period.start_date, period.end_date), carried: !s ? null : s > period.end_date ? 'before' : s > period.start_date ? 'partial' : null };
}

export async function evaluate({ period, officialIds = null, f = null, includePending = false }) {
  const proxy = period.scheme === 'proxy';
  f ??= await frame(period.scheme, period.code);
  const apps = await q(
    `SELECT a.* FROM appointments a JOIN officials o ON o.id=a.official_id
     WHERE o.dataset=$1 AND a.status <> 'rejected' AND ($2::bigint[] IS NULL OR a.official_id = ANY($2)) ORDER BY a.start_date NULLS LAST`,
    [period.dataset, officialIds]);
  const vals = await q("SELECT * FROM indicator_values WHERE period_id=$1 AND (status='verified' OR ($2 AND status='pending')) ORDER BY status='verified', id", [period.id, includePending]);
  const byOfficial = Map.groupBy(apps, (a) => a.official_id);
  const out = new Map();
  for (const [oid, list] of byOfficial) {
    const { post, days, carried = null } = proxy ? currentPost(list, period) : assessedPost(list, period);
    const values = new Map();
    if (post) {
      // Narrower evidence wins: individual, then head only, then institution-wide.
      for (const scope of ['all', 'head', 'individual']) {
        for (const v of vals) {
          if (v.institution_id !== post.institution_id || v.scope !== scope) continue;
          if (scope === 'head' && post.category === 'deputy') continue;
          if (scope === 'individual' && v.official_id !== oid) continue;
          values.set(v.indicator_id, v);
        }
      }
    }
    const result = assess({ criteria: f.criteria, indicators: post ? f.forInstitution(post.institution_id) : f.indicators, values, tenureDays: proxy ? 0 : post ? days : 0, rules: rulesFor(period.scheme) });
    out.set(oid, { ...result, methodology_version: versionOf(period.scheme), tenure_days: days, carried, post_start: post?.start_date ?? null, institution_id: post?.institution_id ?? null, post_title_id: post?.title_id ?? null, post_title_en: post?.title_en ?? null });
  }
  return out;
}

/** One provisional result for each institution, whether or not an official is assessed there. */
export async function institutionScores(period) {
  if (period.scheme !== 'proxy' || !(await setting('show_provisional', true))) return new Map();
  const f = await frame(period.scheme, period.code), vals = await q("SELECT * FROM indicator_values WHERE period_id=$1 AND scope='all' AND status IN ('verified','pending') ORDER BY status='verified', id", [period.id]);
  return new Map([...Map.groupBy(vals, (v) => v.institution_id)].map(([id, vs]) => {
    const r = assess({ criteria: f.criteria, indicators: f.forInstitution(id), values: new Map(vs.map((v) => [v.indicator_id, v])), tenureDays: 0, rules: rulesFor(period.scheme) });
    return [id, r.overall === null ? null : { overall: r.overall, classification: r.classification, completeness: r.completeness, provisional: true, criteria: Object.fromEntries(r.criteria.map((c) => [c.code, c.score])) }];
  }));
}

export async function periodFor(dataset, code) {
  const p = code
    ? await one('SELECT * FROM periods WHERE code=$1 AND dataset=$2', [code, dataset])
    // Default: the period with the most evidence of its own year, the latest one on a tie.
    : await one("SELECT p.* FROM periods p WHERE dataset=$1 AND start_date <= current_date ORDER BY (SELECT count(*) FROM indicator_values v JOIN indicators i ON i.id=v.indicator_id AND i.scheme=p.scheme WHERE v.period_id=p.id AND v.status<>'rejected' AND (v.data_year IS NULL OR v.data_year=extract(year FROM p.start_date))) DESC, start_date DESC LIMIT 1", [dataset]);
  if (!p) throw new ApiError(404, 'period_not_found');
  return p;
}

const photo = (r) => (r.photo_asset_id ? { url: `/api/v1/photos/${r.photo_asset_id}`, verified: r.photo_verified, credit: r.photo_credit, source_url: r.photo_source_url } : null);

/** What the public may see: a published result, or an honest "insufficient" with live completeness. */
function publicResult(pub, live, prov = null) {
  if (pub) return { overall: pub.overall, classification: pub.classification, completeness: pub.completeness, published: true };
  // Proxy results may be shown before approval, but never without saying so.
  if (prov) return { overall: prov.overall, classification: prov.classification, completeness: prov.completeness, published: false, provisional: true, carried: prov.carried, inst: prov.institution_id };
  return { overall: null, classification: INSUFFICIENT.code, completeness: live?.completeness ?? 0, published: false };
}

/** Results computed from collected evidence, for proxy periods while the setting allows it. */
export async function provisional(period, f = null, officialIds = null) {
  if (period.scheme !== 'proxy' || !(await setting('show_provisional', true))) return new Map();
  return new Map([...(await evaluate({ period, officialIds, f, includePending: true }))].filter(([, r]) => r.overall !== null));
}

export async function listOfficials({ dataset, period, status = 'active', q: search, category, sector, classification, institution, sort = 'protocol' }) {
  const former = status === 'former';
  const rows = await q(
    `SELECT o.id, o.slug, o.full_name, i.emblem_asset_id, i.emblem_credit, o.photo_asset_id, o.photo_verified, o.photo_credit, o.photo_source_url, o.party, o.party_status,
       a.category, a.title_id, a.title_en, a.start_date, a.end_date, a.end_reason_id, a.end_reason_en, i.code AS institution, i.name_id AS inst_id, i.name_en AS inst_en, i.sector,
       (SELECT json_agg(json_build_object('title_id',b.title_id,'title_en',b.title_en,'institution',bi.code,'sector',bi.sector,'inst_id',bi.name_id,'inst_en',bi.name_en))
          FROM appointments b JOIN institutions bi ON bi.id=b.institution_id WHERE b.official_id=o.id AND b.end_date IS NULL AND b.id<>a.id AND b.status<>'rejected') AS concurrent
     FROM officials o JOIN LATERAL (
       SELECT * FROM appointments a WHERE a.official_id=o.id AND a.status<>'rejected' AND ${former ? 'a.end_date IS NOT NULL' : 'a.end_date IS NULL'}
       ORDER BY ${former ? 'a.end_date DESC,' : ''} a.is_primary DESC, ${catRank} LIMIT 1) a ON true
     JOIN institutions i ON i.id=a.institution_id
     WHERE o.dataset=$1 ${former ? "AND NOT EXISTS (SELECT 1 FROM appointments x WHERE x.official_id=o.id AND x.end_date IS NULL AND x.status<>'rejected')" : ''}
     ORDER BY ${catRank}, i.id, a.start_date, o.full_name`, [dataset]);
  const [live, prov, pubs] = await Promise.all([
    evaluate({ period }), provisional(period),
    q("SELECT official_id, overall, classification, completeness FROM assessments WHERE period_id=$1 AND status='published'", [period.id]),
  ]);
  const pm = new Map(pubs.map((p) => [p.official_id, p])), codes = new Map((await q('SELECT id, code FROM institutions')).map((i) => [i.id, i.code]));
  let out = rows.map(({ id, emblem_asset_id, emblem_credit, photo_asset_id, photo_verified, photo_credit, photo_source_url, party, party_status, ...r }) => ({
    ...r, emblem: emblem_asset_id ? { url: `/api/v1/emblems/${emblem_asset_id}`, credit: emblem_credit } : null, concurrent: r.concurrent ?? [], party: party_status === 'verified' ? party : null,
    photo: photo({ photo_asset_id, photo_verified, photo_credit, photo_source_url }),
    assessment: (({ inst, ...a }) => ({ ...a, ...(inst ? { institution: codes.get(inst) } : {}) }))(publicResult(pm.get(id), live.get(id), former ? null : prov.get(id))),
  }));
  if (search) {
    const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
    out = out.filter((r) => {
      const hay = [r.full_name, r.title_id, r.title_en, r.inst_id, r.inst_en, ...r.concurrent.flatMap((c) => [c.title_id, c.title_en, c.inst_id, c.inst_en])].join(' ').toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  if (category) out = out.filter((r) => r.category === category);
  if (sector) out = out.filter((r) => r.sector === sector || r.concurrent.some((c) => c.sector === sector));
  if (institution) out = out.filter((r) => r.institution === institution || r.concurrent.some((c) => c.institution === institution));
  if (classification) out = out.filter((r) => r.assessment.classification === classification);
  const cmp = {
    name: (a, b) => a.full_name.localeCompare(b.full_name, 'id'),
    score: (a, b) => (b.assessment.overall ?? -1) - (a.assessment.overall ?? -1) || a.full_name.localeCompare(b.full_name, 'id'),
    completeness: (a, b) => b.assessment.completeness - a.assessment.completeness || a.full_name.localeCompare(b.full_name, 'id'),
    tenure: (a, b) => (a.start_date ?? '9').localeCompare(b.start_date ?? '9'),
  }[sort];
  return cmp ? out.sort(cmp) : out;
}

const src = (p) => `(SELECT json_build_object('id',s.id,'title',s.title,'publisher',s.publisher,'url',s.url,'kind',s.kind,'published_at',s.published_at,'document_id',s.document_id) FROM sources s WHERE s.id=${p}) AS source`;

export async function officialDetail(slug, periodCode) {
  const o = await one('SELECT * FROM officials WHERE slug=$1', [slug]);
  if (!o) throw notFound();
  const period = await periodFor(o.dataset, periodCode);
  const f = await frame(period.scheme, period.code);
  const shown_ = (await setting('show_pending', true)) ? ['verified', 'pending'] : ['verified'];
  const [apps, facts, wealth, commitments, history, live, gathered] = await Promise.all([
    q(`SELECT a.id, a.category, a.title_id, a.title_en, a.start_date, a.end_date, a.end_reason_id, a.end_reason_en, a.decree, a.is_primary, a.status, a.institution_id, i.code AS institution, i.name_id AS inst_id, i.name_en AS inst_en, i.sector, i.emblem_asset_id, i.emblem_credit, i.emblem_source_url, ${src('a.source_id')}
       FROM appointments a JOIN institutions i ON i.id=a.institution_id WHERE a.official_id=$1 AND a.status<>'rejected' ORDER BY a.end_date IS NULL DESC, a.is_primary DESC, a.start_date DESC NULLS LAST`, [o.id]),
    q(`SELECT kind, title_id, title_en, organization, degree, field, year_start, year_end, status, ${src('source_id')} FROM official_facts WHERE official_id=$1 AND status=ANY($2::verification[]) ORDER BY degree DESC NULLS LAST, year_end DESC NULLS LAST, id`, [o.id, shown_]),
    q(`SELECT report_year, report_date, report_type, land_buildings, vehicles, other_movable, securities, cash, other_assets, total_assets, liabilities, net_wealth, rounded, status, ${src('source_id')} FROM lhkpn WHERE official_id=$1 AND status=ANY($2::verification[]) ORDER BY report_year DESC, report_date DESC NULLS LAST`, [o.id, shown_]),
    q(`SELECT c.id, c.title_id, c.title_en, c.made_on, c.due_on, c.progress, c.status, i.name_id AS inst_id, i.name_en AS inst_en, ${src('c.source_id')} FROM commitments c JOIN institutions i ON i.id=c.institution_id
       WHERE c.status=ANY($2::verification[]) AND (c.official_id=$1 OR (c.official_id IS NULL AND c.institution_id IN (SELECT institution_id FROM appointments WHERE official_id=$1 AND end_date IS NULL))) ORDER BY c.due_on NULLS LAST`, [o.id, shown_]),
    q(`SELECT p.code, p.name_id, p.name_en, p.start_date, a.overall, a.classification, a.completeness, a.result, a.revision, a.published_at FROM assessments a JOIN periods p ON p.id=a.period_id
       WHERE a.official_id=$1 AND a.status='published' ORDER BY p.start_date`, [o.id]),
    evaluate({ period, officialIds: [o.id], f }),
    evaluate({ period, officialIds: [o.id], f, includePending: shown_.length > 1 }),
  ]);
  const pub = await one("SELECT * FROM assessments WHERE official_id=$1 AND period_id=$2 AND status='published'", [o.id, period.id]);
  const lv = live.get(o.id), serving = apps.some((a) => !a.end_date);
  const prov = pub || !serving ? null : (await provisional(period, f, [o.id])).get(o.id) ?? null;
  const shown = pub?.result ?? prov ?? lv, final = !!(pub || prov);
  const inst = shown?.institution_id;
  const defs = new Map((inst ? f.forInstitution(inst) : f.indicators).map((i) => [i.id, i]));
  // Collected but unverified evidence is listed next to the verified kind, without its score.
  const gv = gathered.get(o.id), same = gv && gv.institution_id === inst;
  const waiting = new Map(same ? gv.criteria.flatMap((c) => c.indicators.map((i) => [i.indicator_id, i.value_id])) : []);
  const ids = [...(shown?.criteria ?? []).flatMap((c) => c.indicators.map((i) => i.value_id)), ...waiting.values()].filter(Boolean);
  const vals = new Map((ids.length ? await q(`SELECT v.id, v.baseline, v.target, v.actual, v.page, v.quote, v.note_id, v.note_en, v.scope, v.status, v.origin, v.verified_at, v.basis, v.basis_id, v.basis_en, v.data_year, ${src('v.source_id')} FROM indicator_values v WHERE v.id = ANY($1)`, [ids]) : []).map((v) => [v.id, v]));
  const findings = inst ? await q(`SELECT kind, text_id, text_en, status, ${src('source_id')} FROM findings WHERE status=ANY($4::verification[]) AND period_id=$1 AND (official_id=$2 OR (official_id IS NULL AND (institution_id=$3 OR ($5 AND institution_id IN (SELECT institution_id FROM appointments WHERE official_id=$2 AND end_date IS NULL))))) ORDER BY official_id NULLS LAST, id`, [period.id, o.id, inst, shown_, period.scheme === 'proxy' && serving]) : [];
  const medians = new Map(period.scheme === 'proxy' ? (await q("SELECT indicator_id, percentile_cont(0.5) WITHIN GROUP (ORDER BY actual) AS m FROM indicator_values WHERE period_id=$1 AND basis='own' AND status<>'rejected' GROUP BY 1", [period.id])).map((r) => [r.indicator_id, Number(r.m)]) : []);
  // Under the proxy scheme sourced findings are shown as notes, next to the arithmetic highlights.
  const notes = period.scheme === 'proxy' ? [...(prov ? flags(prov, vals) : []), ...findings.splice(0)] : [];
  if (prov) findings.push(...highlights(prov, defs, vals, medians));
  const institution = inst ? await one('SELECT code, name_id, name_en FROM institutions WHERE id=$1', [inst]) : null;
  const borrowed = [...vals.values()].find((v) => v.basis !== 'own' && v.basis_id && !/SPBE/.test(v.basis_id));
  const text = prov ? explain({ name: o.full_name, period, result: prov, criteria: f.criteria, institution, basis: borrowed ? { id: borrowed.basis_id, en: borrowed.basis_en } : null }) : null;
  const cmed = period.scheme === 'proxy' ? await criterionMedians(period, f) : new Map();
  const cdef = new Map(f.criteria.map((c) => [c.code, c]));
  const reasons = prov ? [] : pub ? shown.reasons : [{ code: lv?.overall != null ? 'awaiting_approval' : 'not_published' }, ...(lv?.reasons ?? [])];
  return {
    slug: o.slug, full_name: o.full_name, dataset: o.dataset, photo: photo(o),
    active: serving,
    bio: o.bio_id && shown_.includes(o.bio_status) ? { id: o.bio_id, en: o.bio_en, status: o.bio_status } : null,
    party: o.party ? { name: o.party, status: o.party_status, source: await one('SELECT id,title,publisher,url,kind FROM sources WHERE id=$1', [o.party_source_id]) } : null,
    appointments: apps.map(({ emblem_asset_id, emblem_credit, emblem_source_url, ...a }) => ({ ...a, emblem: emblem_asset_id ? { url: `/api/v1/emblems/${emblem_asset_id}`, credit: emblem_credit, source_url: emblem_source_url } : null })), facts, lhkpn: wealth, commitments,
    achievements: findings.filter((x) => x.kind === 'achievement'), weaknesses: findings.filter((x) => x.kind === 'weakness'),
    notes,
    period: { code: period.code, name_id: period.name_id, name_en: period.name_en, note_id: period.note_id, note_en: period.note_en },
    assessment: {
      ...(({ inst: _, ...a }) => a)(publicResult(pub, lv, prov)), capped: final ? shown.capped ?? null : null, reasons, scheme: period.scheme, institution, post_start: shown?.post_start ?? null, basis: borrowed ? { kind: borrowed.basis, id: borrowed.basis_id, en: borrowed.basis_en } : null, collected: same ? gv.completeness : 0, tenure_days: shown?.tenure_days ?? null, revision: pub?.revision ?? null, published_at: pub?.published_at ?? null,
      methodology_version: shown?.methodology_version ?? versionOf(period.scheme),
      assessed_post: shown?.post_title_id ? { id: shown.post_title_id, en: shown.post_title_en } : null,
      explanation: pub ? { id: pub.explanation_id, en: pub.explanation_en, engine: pub.explanation_engine } : text ? { ...text, engine: 'template' } : null,
      dimensions: Object.fromEntries(f.dimensions.map((d) => [d.code, final ? shown.dimensions[d.code] : { score: null, coverage: lv?.dimensions?.[d.code]?.coverage ?? 0 }])),
      criteria: (shown?.criteria ?? []).map((c) => ({
        code: c.code, name_id: cdef.get(c.code)?.name_id, name_en: cdef.get(c.code)?.name_en, median: cmed.get(c.code) ?? null, weight: c.weight, score: final ? c.score : null, coverage: c.coverage, verified: c.verified, total: c.total,
        indicators: c.indicators.map((i) => {
          const d = defs.get(i.indicator_id), v = vals.get(i.value_id) ?? null, w = v ? null : vals.get(waiting.get(i.indicator_id)) ?? null;
          return { code: i.code, name_id: d.name_id, name_en: d.name_en, unit_id: d.unit_id, unit_en: d.unit_en, weight: d.weight, method: d.method, params: d.params, source_hint: d.source_hint ?? null, adapted: !!d.adapted, score: i.score, evidence: v, pending: w && w.status === 'pending' ? w : null };
        }),
      })),
    },
    history: period.scheme === 'proxy' ? await yearly(o, serving) : history.map(({ result, ...h }) => ({ ...h, criteria: Object.fromEntries(result.criteria.map((c) => [c.code, c.score])) })),
  };
}

/** The result of the same post in every year on the proxy scheme. */
async function yearly(o, serving) {
  if (!serving) return [];
  const out = [];
  for (const p of await q("SELECT * FROM periods WHERE dataset=$1 AND scheme='proxy' ORDER BY start_date", [o.dataset])) {
    const r = (await provisional(p, null, [o.id])).get(o.id);
    out.push({ code: p.code, name_id: p.name_id, name_en: p.name_en, start_date: p.start_date, overall: r?.overall ?? null, classification: r?.classification ?? INSUFFICIENT.code, completeness: r?.completeness ?? 0, criteria: Object.fromEntries((r?.criteria ?? []).map((c) => [c.code, c.score])) });
  }
  return out;
}

/** Warnings that follow from the evidence by one rule for every institution. */
function flags(r, vals) {
  const by = new Map(r.criteria.flatMap((c) => c.indicators).map((i) => [i.code, vals.get(i.value_id)])), out = [];
  const add = (v, id, en) => out.push({ kind: 'weakness', text_id: id, text_en: en, status: v.status, source: v.source, computed: true });
  const yr = (v) => v.data_year ?? '';
  const spi = by.get('X0'), omb = by.get('X14'), kip = by.get('X15');
  if (spi && spi.actual < LOW_SPI) add(spi, `Indeks integritas KPK ${yr(spi)} sebesar ${fmt(spi.actual, 'id')}, kategori Rentan, yaitu kategori terendah.`, `KPK integrity index for ${yr(spi)} of ${fmt(spi.actual, 'en')}, in the Vulnerable category, the lowest one.`);
  if (omb && omb.actual % 10 === 2) add(omb, `Ombudsman menemukan maladministrasi dalam pelayanan publik ${yr(omb)}.`, `The Ombudsman found maladministration in ${yr(omb)} public services.`);
  if (omb && omb.actual % 10 === 1) add(omb, `Ombudsman mencatat potensi maladministrasi dalam pelayanan publik ${yr(omb)}.`, `The Ombudsman noted potential maladministration in ${yr(omb)} public services.`);
  if (omb && omb.actual < 30) add(omb, `Kualitas pelayanan publik dinilai ${omb.actual < 20 ? 'terendah' : 'rendah'} oleh Ombudsman.`, `The Ombudsman rated public service quality as ${omb.actual < 20 ? 'lowest' : 'low'}.`);
  const sakip = by.get('X16'), ipp = by.get('X17');
  if (sakip && sakip.actual <= 4) add(sakip, `Akuntabilitas kinerja (SAKIP) ${yr(sakip)} berpredikat ${['', 'D', 'C', 'CC', 'B'][sakip.actual]}, di bawah BB yang diraih sebagian besar institusi.`, `Performance accountability (SAKIP) for ${yr(sakip)} was graded ${['', 'D', 'C', 'CC', 'B'][sakip.actual]}, below the BB held by most institutions.`);
  if (ipp && ipp.actual <= 2) add(ipp, `Indeks pelayanan publik ${yr(ipp)} berpredikat ${['', 'C', 'B-'][ipp.actual]}, salah satu yang terendah.`, `The ${yr(ipp)} public service index was graded ${['', 'C', 'B-'][ipp.actual]}, one of the lowest.`);
  if (kip && kip.actual === 0) add(kip, 'Komisi Informasi Pusat menetapkan institusi ini Tidak Informatif, kategori terendah.', 'The Central Information Commission declared this institution Not Informative, the lowest category.');
  return out;
}

/** The indicators that stand furthest above and below the median institution. Arithmetic only. */
function highlights(r, defs, vals, medians) {
  const xs = r.criteria.flatMap((c) => c.indicators).filter((i) => i.value_id && ['higher', 'points'].includes(defs.get(i.indicator_id).method) && medians.has(i.indicator_id)).map((i) => { const v = vals.get(i.value_id), m = medians.get(i.indicator_id), k = Number(v.target) || 100; return { d: defs.get(i.indicator_id), v, m, gap: ((v.actual - m) / k) * 100 }; }).sort((a, b) => b.gap - a.gap);
  const line = ({ d, v, m }, l, up) => (l === 'id' ? `${d.name_id} ${fmt(v.actual, l)}, ${up ? 'di atas' : 'di bawah'} median institusi ${fmt(m, l)}.` : `${d.name_en} ${fmt(v.actual, l)}, ${up ? 'above' : 'below'} the institutional median of ${fmt(m, l)}.`);
  const make = (x, up) => ({ kind: up ? 'achievement' : 'weakness', text_id: line(x, 'id', up), text_en: line(x, 'en', up), status: x.v.status, source: x.v.source, computed: true });
  return [...xs.filter((x) => x.gap > 0).slice(0, 3).map((x) => make(x, true)), ...xs.filter((x) => x.gap < 0).slice(-3).reverse().map((x) => make(x, false))];
}
const mid = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) * 50) / 100; };
/** Median of each aspect across institutions, so that large ministries do not count several times. */
async function criterionMedians(period, f) {
  // Every institution counts once, also one led by an official whose main post is elsewhere.
  const all = [...(await institutionScores(period)).values()].filter(Boolean);
  return new Map(f.criteria.map((c) => [c.code, mid(all.map((r) => r.criteria[c.code]).filter((x) => x !== null && x !== undefined))]));
}

/** Institutions by class for every year, one count per institution that has a serving official. */
async function trend(dataset, period, list) {
  if (period.scheme !== 'proxy') return [];
  const codes = new Map((await q('SELECT id, code FROM institutions WHERE dataset=$1', [dataset])).map((i) => [i.id, i.code]));
  const led = new Set(list.flatMap((r) => [r.institution, ...r.concurrent.map((c) => c.institution)])), out = [];
  for (const p of await q("SELECT * FROM periods WHERE dataset=$1 AND scheme='proxy' ORDER BY start_date", [dataset])) {
    const xs = [...(await institutionScores(p))].filter(([id, r]) => r && led.has(codes.get(id))).map(([, r]) => r);
    out.push({ code: p.code, name_id: p.name_id, name_en: p.name_en, institutions: xs.length, median: mid(xs.map((r) => r.overall)), by_classification: xs.reduce((m, r) => ({ ...m, [r.classification]: (m[r.classification] ?? 0) + 1 }), {}) });
  }
  return out;
}

export async function overview(dataset, period) {
  const list = await listOfficials({ dataset, period });
  const f = await frame(period.scheme, period.code);
  const count = (key) => list.reduce((m, r) => { const k = typeof key === 'function' ? key(r) : r[key]; m[k] = (m[k] || 0) + 1; return m; }, {});
  const pubs = await q(`SELECT a.official_id, a.result FROM assessments a JOIN officials o ON o.id=a.official_id
    WHERE a.period_id=$1 AND a.status='published' AND a.overall IS NOT NULL AND EXISTS (SELECT 1 FROM appointments x WHERE x.official_id=o.id AND x.end_date IS NULL)`, [period.id]);
  const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) * 50) / 100; };
  const cmed = period.scheme === 'proxy' && !pubs.length ? await criterionMedians(period, f) : null;
  const live = await evaluate({ period, f });
  const act = [...live.values()];
  const got = [...(await evaluate({ period, f, includePending: true })).values()];
  const mean = (xs, code) => (xs.length ? Math.round(xs.reduce((s, r) => s + r.criteria.find((x) => x.code === code).coverage, 0) / xs.length * 100) / 100 : 0);
  const review = await one(`SELECT count(*) FILTER (WHERE v.status='verified') verified, count(*) FILTER (WHERE v.status='pending') pending FROM indicator_values v JOIN periods p ON p.id=v.period_id WHERE p.dataset=$1`, [dataset]);
  return {
    period: { code: period.code, name_id: period.name_id, name_en: period.name_en, note_id: period.note_id, note_en: period.note_en },
    trend: await trend(dataset, period, list),
    total: list.length, by_category: count('category'), by_sector: count('sector'), by_classification: count((r) => r.assessment.classification),
    scored: list.filter((r) => r.assessment.overall !== null).length,
    completeness_median: median(list.map((r) => r.assessment.completeness)),
    provisional: list.filter((r) => r.assessment.provisional).length, scheme: period.scheme,
    criteria: f.criteria.map((c) => ({ code: c.code, name_id: c.name_id, name_en: c.name_en, weight: c.weight, median: cmed ? cmed.get(c.code) : median(pubs.map((p) => p.result.criteria.find((x) => x.code === c.code)?.score).filter((x) => x !== null && x !== undefined)), coverage: mean(act, c.code), collected: mean(got, c.code) })),
    evidence: review,
    profile: await one(`SELECT (SELECT count(DISTINCT official_id) FROM lhkpn l JOIN officials o ON o.id=l.official_id WHERE o.dataset=$1 AND l.status<>'rejected' AND EXISTS (SELECT 1 FROM appointments a WHERE a.official_id=o.id AND a.end_date IS NULL)) AS lhkpn, (SELECT count(DISTINCT official_id) FROM official_facts l JOIN officials o ON o.id=l.official_id WHERE o.dataset=$1 AND l.kind='education' AND l.status<>'rejected' AND EXISTS (SELECT 1 FROM appointments a WHERE a.official_id=o.id AND a.end_date IS NULL)) AS education`, [dataset]),
    vacancies: await q(`SELECT v.title_id, v.title_en, v.since, v.note_id, v.note_en, i.code AS institution, i.sector, ${src('v.source_id')} FROM vacancies v JOIN institutions i ON i.id=v.institution_id WHERE v.filled_at IS NULL AND i.dataset=$1`, [dataset]),
    officials: list.map((r) => ({ slug: r.slug, full_name: r.full_name, title_id: r.title_id, title_en: r.title_en, category: r.category, sector: r.sector, start_date: r.start_date, assessment: r.assessment })),
  };
}
export const events = (dataset) => q(`SELECT e.id, e.event_date, e.title_id, e.title_en, e.detail_id, e.detail_en, e.decree, ${src('e.source_id')} FROM cabinet_events e WHERE e.dataset=$1 ORDER BY event_date DESC, id DESC`, [dataset]);

export async function meta(dataset) {
  const now = await periodFor(dataset), f = await frame(now.scheme, now.code);
  const strip = ({ position, ...r }) => r;
  const logo = await setting('logo_asset_id', null);
  return {
    dataset, criteria: f.criteria.map(strip), dimensions: f.dimensions.map(strip),
    indicators: f.indicators.map(({ id, ...r }) => r), scheme: now.scheme,
    bands: BANDS, insufficient: INSUFFICIENT, rules: rulesFor(now.scheme), methodology_version: versionOf(now.scheme),
    periods: await q('SELECT code, name_id, name_en, note_id, note_en, start_date, end_date, status FROM periods p WHERE dataset=$1 AND (p.id=$2 OR EXISTS (SELECT 1 FROM indicator_values v WHERE v.period_id=p.id AND v.status<>\'rejected\')) ORDER BY start_date DESC', [dataset, now.id]),
    current_period: now.code,
    logo: logo ? `/api/v1/brand/logo?v=${logo}` : null,
    roster_checked_on: await setting('roster_checked_on', null),
    sample_enabled: await setting('sample_enabled', true),
  };
}

export async function listInstitutions(dataset, period = null) {
  const rows = await q(`SELECT i.id, i.code, i.name_id, i.name_en, i.kind, i.sector, CASE WHEN i.emblem_asset_id IS NOT NULL THEN json_build_object('url', '/api/v1/emblems/' || i.emblem_asset_id, 'credit', i.emblem_credit, 'source_url', i.emblem_source_url) END AS emblem,
      CASE WHEN i.staff IS NOT NULL OR i.staff_note_id IS NOT NULL THEN json_build_object('count', i.staff, 'as_of', i.staff_as_of, 'note_id', i.staff_note_id, 'note_en', i.staff_note_en, 'source', CASE WHEN s.id IS NOT NULL THEN json_build_object('title', s.title, 'publisher', s.publisher, 'url', s.url, 'kind', s.kind) END) END AS staff
    FROM institutions i LEFT JOIN sources s ON s.id=i.staff_source_id WHERE i.dataset=$1 AND i.active ORDER BY i.id`, [dataset]);
  const by = period ? await institutionScores(period) : new Map();
  return rows.map(({ id, ...r }) => (by.get(id) ? { ...r, assessment: by.get(id) } : r));
}
export async function institutionIndicators(code) {
  const i = await one('SELECT id, code, name_id, name_en, dataset FROM institutions WHERE code=$1', [code]);
  if (!i) throw notFound();
  const p = await periodFor(i.dataset);
  return { institution: i, indicators: (await frame(p.scheme, p.code)).forInstitution(i.id).map(({ id, ...r }) => r) };
}
