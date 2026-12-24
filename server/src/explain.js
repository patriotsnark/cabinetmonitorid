// Bilingual explanations built only from the computed result. Nothing here can add a fact.
import { BANDS, INSUFFICIENT } from './scoring.js';
const label = (code, l) => (BANDS.find((b) => b.code === code) ?? INSUFFICIENT)[l];
export const fmt = (n, l, d = 2) => (n === null || n === undefined ? '' : Number(n).toLocaleString(l === 'id' ? 'id-ID' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }));
const join = (xs, l) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${xs.length > 2 ? ',' : ''} ${l === 'id' ? 'dan' : 'and'} ${xs.at(-1)}`);

const longDate = (d, l) => new Date(`${d}T00:00:00Z`).toLocaleDateString(l === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** Proxy results describe the institution, so the text says so and says what the person had to do with it. */
function explainProxy({ name, period, result, criteria, institution, basis }) {
  const cname = (c, l) => criteria.find((x) => x.code === c)[`name_${l}`], out = {};
  for (const l of ['id', 'en']) {
    const id = l === 'id', s = [], cs = [...result.criteria].filter((c) => c.score !== null).sort((a, b) => b.score - a.score), hi = cs[0], lo = cs.at(-1), i = institution?.[`name_${l}`] ?? '';
    s.push(id ? `Nilai ${fmt(result.overall, l)} (${label(result.classification, l)}) menggambarkan ${i} pada ${period.name_id}, bukan kinerja pribadi ${name}. Semua pejabat di institusi yang sama mendapat nilai yang sama.` : `The score of ${fmt(result.overall, l)} (${label(result.classification, l)}) describes ${i} in ${period.name_en}, not the personal performance of ${name}. Every official in the same institution receives the same score.`);
    s.push(id ? `Aspek tertinggi adalah ${cname(hi.code, l)} (${fmt(hi.score, l)}) dan terendah ${cname(lo.code, l)} (${fmt(lo.score, l)}).` : `The highest aspect is ${cname(hi.code, l)} (${fmt(hi.score, l)}) and the lowest is ${cname(lo.code, l)} (${fmt(lo.score, l)}).`);
    if (result.capped?.why === 'low') s.push(id ? `Hitungan awalnya ${fmt(result.capped.before, l)}, tetapi dibatasi ${fmt(result.capped.max, l)} karena indeks integritas KPK institusi ini masuk kategori Rentan.` : `The initial figure was ${fmt(result.capped.before, l)}, held at ${fmt(result.capped.max, l)} because the KPK integrity index of this institution is in the Vulnerable category.`);
    if (result.capped?.why === 'borrowed') s.push(id ? `Hitungan awalnya ${fmt(result.capped.before, l)}, tetapi dibatasi ${fmt(result.capped.max, l)} karena institusi ini belum pernah disurvei sendiri.` : `The initial figure was ${fmt(result.capped.before, l)}, held at ${fmt(result.capped.max, l)} because this institution has not been surveyed on its own.`);
    if (result.carried === 'before') s.push(id ? `${name} baru menjabat pada ${longDate(result.post_start, l)}, setelah periode ini berakhir, jadi nilai ini adalah kondisi awal yang ia terima.` : `${name} took office on ${longDate(result.post_start, l)}, after this period ended, so the score is the starting point inherited.`);
    if (result.carried === 'partial') s.push(id ? `${name} mulai menjabat pada ${longDate(result.post_start, l)}, di tengah periode ini.` : `${name} took office on ${longDate(result.post_start, l)}, part-way through this period.`);
    if (basis?.[l]) s.push(basis[l]);
    out[l] = s.join(' ');
  }
  return out;
}

export function explain({ name, period, result, criteria, indicators, ...more }) {
  if (period.scheme === 'proxy' && result.overall !== null) return explainProxy({ name, period, result, criteria, ...more });
  const cname = (c, l) => criteria.find((x) => x.code === c)[`name_${l}`];
  const iname = (id, l) => indicators.find((x) => x.id === id)[`name_${l}`];
  const out = {};
  for (const l of ['id', 'en']) {
    const id = l === 'id', p = period[`name_${l}`], s = [];
    if (result.overall === null) {
      s.push(id ? `${name} belum dapat dinilai untuk ${p} karena data tidak memadai. Kelengkapan data terverifikasi baru ${fmt(result.completeness, l)} persen.`
        : `${name} cannot be scored for ${p} because the data is insufficient. Verified data completeness stands at ${fmt(result.completeness, l)} percent.`);
      const gaps = result.reasons.filter((r) => r.code === 'criterion_coverage').map((r) => cname(r.criterion, l));
      if (gaps.length) s.push(id ? `Bukti belum cukup pada ${join(gaps, l)}.` : `Evidence falls short on ${join(gaps, l)}.`);
      const t = result.reasons.find((r) => r.code === 'tenure');
      if (t) s.push(id ? `Masa jabatan dalam periode ini ${t.days} hari, di bawah syarat minimum ${t.required} hari.` : `Time in office during this period was ${t.days} days, below the ${t.required}-day minimum.`);
      if (result.reasons.some((r) => r.code === 'tenure_unknown')) s.push(id ? 'Tanggal mulai menjabat belum terverifikasi.' : 'The start date in office is not yet verified.');
    } else {
      s.push(id ? `${name} memperoleh nilai akhir ${fmt(result.overall, l)} untuk ${p}, dengan klasifikasi ${label(result.classification, l)}. Kelengkapan data ${fmt(result.completeness, l)} persen.`
        : `${name} received an overall score of ${fmt(result.overall, l)} for ${p}, classified as ${label(result.classification, l)}. Data completeness is ${fmt(result.completeness, l)} percent.`);
      const cs = [...result.criteria].sort((a, b) => b.score - a.score), hi = cs[0], lo = cs.at(-1);
      s.push(id ? `Kriteria tertinggi adalah ${cname(hi.code, l)} (${fmt(hi.score, l)}) dan terendah ${cname(lo.code, l)} (${fmt(lo.score, l)}).`
        : `The highest criterion is ${cname(hi.code, l)} (${fmt(hi.score, l)}) and the lowest is ${cname(lo.code, l)} (${fmt(lo.score, l)}).`);
      const ind = result.criteria.flatMap((c) => c.indicators).filter((i) => i.score !== null).sort((a, b) => a.score - b.score);
      const weak = ind.filter((i) => i.score < 60).slice(0, 3);
      if (weak.length) s.push(id ? `Indikator yang paling menekan nilai: ${join(weak.map((i) => `${iname(i.indicator_id, l)} (${fmt(i.score, l)})`), l)}.` : `Indicators that weigh most on the score: ${join(weak.map((i) => `${iname(i.indicator_id, l)} (${fmt(i.score, l)})`), l)}.`);
      const miss = result.criteria.flatMap((c) => c.indicators).filter((i) => i.score === null);
      if (miss.length) s.push(id ? `${miss.length} indikator belum memiliki bukti terverifikasi dan tidak diberi nilai pengganti.` : miss.length === 1 ? '1 indicator has no verified evidence and was not given a substitute value.' : `${miss.length} indicators have no verified evidence and were not given substitute values.`);
    }
    out[l] = s.join(' ');
  }
  return out;
}
