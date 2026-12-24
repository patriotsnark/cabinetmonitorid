// ICPM scoring engine. Pure functions, no I/O. The website, the API, the PDF
// reports and the Android app all display what this module returns.

export const METHODOLOGY_VERSION = '1.0';

export const RULES = Object.freeze({
  minCriterionCoverage: 60, // % of a criterion's indicator weight that must be verified
  minIndicatorsPerCriterion: 2,
  minTenureDays: 90, // days in office within the period
});

export const BANDS = Object.freeze([
  { code: 'outstanding', min: 90, id: 'Kinerja Sangat Unggul', en: 'Outstanding Performance' },
  { code: 'strong', min: 80, id: 'Kinerja Baik', en: 'Strong Performance' },
  { code: 'satisfactory', min: 70, id: 'Kinerja Cukup Baik', en: 'Satisfactory Performance' },
  { code: 'below', min: 60, id: 'Kinerja di Bawah Ekspektasi', en: 'Below Expectations' },
  { code: 'poor', min: 0, id: 'Kinerja Buruk', en: 'Poor Performance' },
]);
export const INSUFFICIENT = Object.freeze({ code: 'insufficient', id: 'Data Tidak Memadai', en: 'Insufficient Data' });

const clamp = (n) => Math.min(100, Math.max(0, n));
// Half-up at two decimals. The epsilon absorbs binary noise such as 1.005.
export const round2 = (n) => Math.round((n + 1e-9) * 100) / 100;

/** Every institution-wide proxy counts, and time in office is reported instead of enforced. */
export const PROXY_RULES = Object.freeze({ minCriterionCoverage: 40, minIndicatorsPerCriterion: 1, minTenureDays: 0 });
export const rulesFor = (scheme) => (scheme === 'proxy' ? PROXY_RULES : RULES);

/** Classify the two-decimal score, so no value can fall between 89.99 and 90. */
export function classify(score) {
  if (score === null || score === undefined || Number.isNaN(score)) return INSUFFICIENT.code;
  const s = round2(score);
  if (s < 0 || s > 100) throw new RangeError(`score out of range: ${s}`);
  return BANDS.find((b) => s >= b.min).code;
}

/** Turn one verified measurement into 0 to 100. Returns null when it cannot be computed. */
export function normalize({ method, params = {}, baseline, target, actual }) {
  const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
  const a = num(actual), t = num(target), b = num(baseline);
  if (a === null || !Number.isFinite(a)) return null;
  switch (method) {
    case 'higher':
      if (t === null) return null;
      if (b !== null && b !== t) return clamp(((a - b) / (t - b)) * 100);
      return t > 0 ? clamp((a / t) * 100) : null;
    case 'lower':
      if (t === null) return null;
      if (b !== null && b !== t) return clamp(((b - a) / (b - t)) * 100);
      if (a <= t) return 100;
      return a > 0 && t >= 0 ? clamp((t / a) * 100) : null;
    case 'band': {
      // Full marks inside [low, high], falling linearly to 0 at `floor` and `ceil`.
      const { low, high, floor, ceil } = params;
      if (a >= low && a <= high) return 100;
      if (a < low) return clamp(((a - floor) / (low - floor)) * 100);
      return clamp(((ceil - a) / (ceil - high)) * 100);
    }
    case 'scale': {
      const hit = (params.levels || []).find((l) => Number(l.value) === a);
      return hit ? clamp(Number(hit.score)) : null;
    }
    case 'points': {
      // Straight lines between published or computed thresholds, ordered by value.
      const ps = params.points ?? [];
      if (ps.length < 2) return null;
      if (a <= ps[0][0]) return clamp(ps[0][1]);
      for (let i = 1; i < ps.length; i++) if (a <= ps[i][0]) { const [x0, y0] = ps[i - 1], [x1, y1] = ps[i]; return clamp(y0 + ((y1 - y0) * (a - x0)) / (x1 - x0)); }
      return clamp(ps.at(-1)[1]);
    }
    default:
      return null;
  }
}

/**
 * @param criteria   [{code, weight}] weights total 100
 * @param indicators [{id, code, criterion_code, dimension_code, weight, method, params}]
 * @param values     Map indicatorId -> {id, baseline, target, actual} (verified only)
 * @param tenureDays days in office inside the assessment period, null if unknown
 */
export function assess({ criteria, indicators, values, tenureDays = null, rules = RULES }) {
  const total = criteria.reduce((s, c) => s + Number(c.weight), 0);
  if (Math.abs(total - 100) > 1e-6) throw new Error(`criteria weights total ${total}, expected 100`);

  const reasons = [];
  const dims = {};
  let completeness = 0;

  const criteriaOut = criteria.map((c) => {
    const slots = indicators.filter((i) => i.criterion_code === c.code);
    const slotWeight = slots.reduce((s, i) => s + Number(i.weight), 0);
    let covered = 0, sum = 0, count = 0;
    const detail = slots.map((i) => {
      const v = values.get(i.id);
      const score = v ? normalize({ ...i, ...v, method: i.method, params: i.params }) : null;
      if (score !== null) {
        covered += Number(i.weight);
        sum += score * Number(i.weight);
        count += 1;
      }
      // Effective weight in the total, reused by the diagnostics. No new weights appear.
      const eff = (Number(c.weight) * Number(i.weight)) / (slotWeight || 1);
      const d = (dims[i.dimension_code] ||= { sum: 0, covered: 0, all: 0, count: 0 });
      d.all += eff;
      if (score !== null) { d.sum += score * eff; d.covered += eff; d.count += 1; }
      return { indicator_id: i.id, code: i.code, value_id: v?.id ?? null, score: score === null ? null : round2(score) };
    });
    const coverage = slotWeight ? (covered / slotWeight) * 100 : 0;
    completeness += (coverage * Number(c.weight)) / 100;
    const ok = coverage + 1e-9 >= rules.minCriterionCoverage && count >= rules.minIndicatorsPerCriterion;
    if (!ok) reasons.push({ code: 'criterion_coverage', criterion: c.code, coverage: round2(coverage) });
    return { code: c.code, weight: Number(c.weight), coverage: round2(coverage), score: ok ? sum / covered : null, verified: count, total: slots.length, indicators: detail };
  });

  if (tenureDays !== null && tenureDays < rules.minTenureDays) reasons.push({ code: 'tenure', days: tenureDays, required: rules.minTenureDays });
  if (tenureDays === null) reasons.push({ code: 'tenure_unknown' });

  // Weights are never redistributed. One unscored criterion means no overall score.
  let overall = reasons.length === 0
    ? round2(criteriaOut.reduce((s, c) => s + (c.score * c.weight) / 100, 0))
    : null;

  // A ceiling keeps strong side aspects from hiding a failed core one, or borrowed figures from earning a top class.
  let capped = null;
  if (overall !== null) for (const i of indicators) {
    const cap = i.params?.cap, v = values.get(i.id);
    if (!cap || !v) continue;
    for (const [why, max] of [['low', Number(v.actual) < cap.below ? cap.max : null], ['borrowed', v.basis && v.basis !== 'own' ? cap.borrowed : null]]) {
      if (max !== null && max !== undefined && overall > max) { capped = { why, before: capped?.before ?? overall, max }; overall = max; }
    }
  }

  const dimensions = Object.fromEntries(Object.entries(dims).map(([code, d]) => {
    const coverage = d.all ? (d.covered / d.all) * 100 : 0;
    const ok = coverage + 1e-9 >= rules.minCriterionCoverage && d.count >= rules.minIndicatorsPerCriterion;
    return [code, { score: ok ? round2(d.sum / d.covered) : null, coverage: round2(coverage) }];
  }));

  return {
    overall,
    classification: classify(overall),
    completeness: round2(completeness),
    criteria: criteriaOut.map((c) => ({ ...c, score: c.score === null ? null : round2(c.score) })),
    dimensions,
    reasons, capped,
    methodology_version: METHODOLOGY_VERSION,
  };
}

/** Whole days of overlap between a tenure and a period, both ends included. */
export function overlapDays(start, end, pStart, pEnd) {
  if (!start) return null;
  const d = (x) => Date.UTC(...String(x).slice(0, 10).split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
  const s = Math.max(d(start), d(pStart));
  const e = Math.min(end ? d(end) : Infinity, d(pEnd));
  return e < s ? 0 : Math.round((e - s) / 86400000) + 1;
}
