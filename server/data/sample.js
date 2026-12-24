// Fictional people and ministries. They exist to show how scoring works and are never mixed
// with the official dataset. Names are plainly made up on purpose.
const people = [
  ['Tokoh Contoh A', 'Sample Person A', 'Kementerian Contoh Alfa', 'Ministry of Sample Alpha', 'human', 'minister', [86, 90, 93, 95]],
  ['Tokoh Contoh B', 'Sample Person B', 'Kementerian Contoh Beta', 'Ministry of Sample Beta', 'economy', 'minister', [74, 79, 83, 86]],
  ['Tokoh Contoh C', 'Sample Person C', 'Kementerian Contoh Gama', 'Ministry of Sample Gamma', 'infrastructure', 'minister', [80, 77, 72, 74]],
  ['Tokoh Contoh D', 'Sample Person D', 'Kementerian Contoh Delta', 'Ministry of Sample Delta', 'food', 'minister', [58, 61, 66, 65]],
  ['Tokoh Contoh E', 'Sample Person E', 'Kementerian Contoh Epsilon', 'Ministry of Sample Epsilon', 'law', 'minister', [66, 60, 52, 47]],
  ['Tokoh Contoh F', 'Sample Person F', 'Kementerian Contoh Zeta', 'Ministry of Sample Zeta', 'polsec', 'minister', [null, null, null, null]],
  ['Tokoh Contoh G', 'Sample Person G', 'Kementerian Koordinator Contoh', 'Coordinating Ministry of Samples', 'governance', 'coordinating', [78, 81, 84, 82]],
  ['Tokoh Contoh H', 'Sample Person H', 'Badan Contoh Eta', 'Sample Agency Eta', 'governance', 'cabinet_level', [null, null, 71, 76]],
];
const LOWER = new Set(['B3', 'S3']);
// Small deterministic variation so the charts have texture. Same output on every install.
const wobble = (a, b, c) => ((a * 37 + b * 101 + c * 53) % 23) - 11;

export async function seedSample(ins, ind) {
  const D = { dataset: 'sample' };
  const src = (await ins('sources', { title: 'Data fiktif untuk peragaan / Fictional data for demonstration', kind: 'sample', ...D })).id;
  const periods = [];
  for (let i = 0; i < 4; i++) {
    const y = 2025 + (i >> 1), h = (i % 2) + 1;
    periods.push((await ins('periods', { code: `contoh-${i + 1}`, name_id: `Periode Contoh ${i + 1}`, name_en: `Sample Period ${i + 1}`, start_date: h === 1 ? `${y}-01-01` : `${y}-07-01`, end_date: h === 1 ? `${y}-06-30` : `${y}-12-31`, ...D })).id);
  }
  const codes = Object.keys(ind);
  for (const [n, [name, , mi, me, sector, category, levels]] of people.entries()) {
    const inst = (await ins('institutions', { code: `contoh-${n + 1}`, name_id: mi, name_en: me, kind: category === 'coordinating' ? 'coordinating' : category === 'minister' ? 'ministry' : 'agency', sector, ...D })).id;
    const o = (await ins('officials', { slug: `tokoh-contoh-${'abcdefgh'[n]}`, full_name: name, party: 'Partai Fiktif', party_status: 'verified', party_source_id: src, bio_id: 'Tokoh ini fiktif. Seluruh data pada halaman ini dibuat untuk memperagakan cara kerja penilaian.', bio_en: 'This person is fictional. Everything on this page was made up to demonstrate how scoring works.', bio_status: 'verified', bio_source_id: src, ...D })).id;
    const T = category === 'coordinating' ? ['Menteri Koordinator Contoh', 'Coordinating Minister of Samples'] : category === 'minister' ? [mi.replace('Kementerian', 'Menteri'), me.replace('Ministry', 'Minister')] : [`Kepala ${mi}`, `Head of ${me}`];
    await ins('appointments', { official_id: o, institution_id: inst, category, title_id: T[0], title_en: T[1], start_date: n === 7 ? '2026-01-05' : '2024-10-21', source_id: src, status: 'verified' });
    await ins('official_facts', { official_id: o, kind: 'education', title_id: 'Sarjana Ilmu Contoh', title_en: 'Bachelor of Sample Studies', organization: 'Universitas Fiktif', degree: 'S1', year_end: '1995', source_id: src, status: 'verified' });
    for (const [k, y] of [2023, 2024, 2025].entries()) await ins('lhkpn', { official_id: o, report_year: y, report_type: 'Periodik', land_buildings: (4 + n) * 1e9, vehicles: 5e8, other_movable: 1e8, securities: 8e8 + k * 1e8, cash: 1e9 + k * 2e8, other_assets: 0, total_assets: (4 + n) * 1e9 + 2.4e9 + k * 3e8, liabilities: 3e8, source_id: src, status: 'verified' });
    for (const [j, pr] of [['delivered', '2026-03-31'], ['in_progress', '2027-06-30'], ['overdue', '2026-09-30']].entries()) await ins('commitments', { institution_id: inst, title_id: `Komitmen contoh ${j + 1}`, title_en: `Sample commitment ${j + 1}`, made_on: '2025-01-15', due_on: pr[1], progress: pr[0], source_id: src, status: 'verified' });
    for (const [pi, level] of levels.entries()) {
      if (n === 7 && pi < 2) continue;
      for (const [ci, code] of codes.entries()) {
        const s = Math.max(5, Math.min(100, (level ?? 70) + wobble(n + 1, ci + 1, pi + 1) * (level > 88 ? 0.4 : 1)));
        if (level === null && ci % 3 !== 0) continue; // person F shows insufficient data
        if ((n * 7 + ci * 5 + pi) % 17 === 0) continue; // a few natural gaps
        const v = { indicator_id: ind[code], institution_id: inst, period_id: periods[pi], source_id: src, origin: 'seed', status: 'verified' };
        if (code === 'A1') Object.assign(v, { actual: s > 60 ? 4 : 3 });
        else if (code === 'B1') Object.assign(v, { actual: Math.round((60 + s * 0.35) * 100) / 100 });
        else if (code === 'G2' || code === 'G4') Object.assign(v, { target: 5, actual: Math.round(s / 2) / 10 });
        else if (LOWER.has(code)) Object.assign(v, code === 'S3' ? { baseline: 5, target: 0, actual: Math.round(5 - s / 20) } : { baseline: 60, target: 25, actual: Math.round((60 - s * 0.35) * 10) / 10 });
        else Object.assign(v, { target: 100, actual: Math.round(s * 10) / 10 });
        await ins('indicator_values', v);
      }
      if (level !== null) for (const kind of ['achievement', 'weakness']) await ins('findings', { institution_id: inst, period_id: periods[pi], kind, text_id: kind === 'achievement' ? 'Contoh capaian untuk memperagakan tampilan.' : 'Contoh kelemahan untuk memperagakan tampilan.', text_en: kind === 'achievement' ? 'Sample achievement to demonstrate the layout.' : 'Sample weakness to demonstrate the layout.', source_id: src, status: 'verified' });
    }
  }
}
