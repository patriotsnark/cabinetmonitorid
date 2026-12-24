// Writes the public site as plain files, so GitHub Pages or any other static host can serve all of it.
// Every answer the website asks for becomes one JSON file, and every report is rendered once per year and language.
import fs from 'node:fs/promises';
import path from 'node:path';
import { q, one } from './db.js';
import { meta, overview, listOfficials, officialDetail, listInstitutions, institutionIndicators, events, periodFor, setting } from './cabinet.js';
import { officialPdf, cabinetPdf, scoresTable, toCsv, toXlsx } from './reports.js';

const EXT = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' };

export async function exportSite(out, { reports = true, log = console.log } = {}) {
  const asset = new Map();
  for (const a of await q("SELECT id, kind, mime FROM assets WHERE kind IN ('photo','emblem','logo')")) asset.set(String(a.id), { ...a, file: `media/${a.kind}-${a.id}.${EXT[a.mime] ?? 'bin'}` });
  const used = new Set(), logo = String(await setting('logo_asset_id', ''));
  const local = (u) => { const id = u.startsWith('/api/v1/brand/logo') ? logo : u.split('/').pop(), a = asset.get(id); if (!a) return u; used.add(id); return a.file; };
  // Same naming as api() in web/src/core.jsx.
  const write = async (url, value) => {
    const f = path.join(out, `data${url.replace(/[?&]/g, '~').replaceAll('=', '-')}.json`);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, JSON.stringify(value, (k, v) => (typeof v === 'string' && /^\/api\/v1\/(emblems|photos|brand)\//.test(v) ? local(v) : v)));
  };
  let answers = 0, files = 0;
  const say = async (url, value) => { answers += 1; await write(url, value); };
  // Only the official data goes public. The fictional demonstration stays on a server install.
  for (const ds of ['official']) {
    const m = { ...await meta(ds), sample_enabled: false };
    await say(`/meta?dataset=${ds}`, m); await say(`/events?dataset=${ds}`, await events(ds));
    const insts = await listInstitutions(ds); await say(`/institutions?dataset=${ds}`, insts);
    for (const i of insts) await say(`/institutions/${i.code}/indicators`, await institutionIndicators(i.code));
    for (const { code } of m.periods) {
      const p = await periodFor(ds, code), key = `dataset=${ds}&period=${code}`;
      const items = await listOfficials({ dataset: ds, period: p }), former = await listOfficials({ dataset: ds, period: p, status: 'former' });
      await say(`/overview?${key}`, await overview(ds, p)); await say(`/institutions?${key}`, await listInstitutions(ds, p));
      await say(`/officials?${key}`, { period: code, total: items.length, items }); await say(`/officials?${key}&status=former`, { period: code, total: former.length, items: former });
      for (const o of [...items, ...former]) await say(`/officials/${o.slug}?period=${code}`, await officialDetail(o.slug, code));
      if (!reports) continue;
      for (const l of ['id', 'en']) {
        const dir = path.join(out, 'reports', code, l); await fs.mkdir(path.join(dir, 'official'), { recursive: true });
        const table = await scoresTable(ds, p, l);
        await fs.writeFile(path.join(dir, 'cabinet.pdf'), await cabinetPdf(ds, p, l)); await fs.writeFile(path.join(dir, 'scores.csv'), toCsv(table)); await fs.writeFile(path.join(dir, 'scores.xlsx'), await toXlsx(table, code)); files += 3;
        for (const o of [...items, ...former]) { await fs.writeFile(path.join(dir, 'official', `${o.slug}.pdf`), await officialPdf(o.slug, l, code)); files += 1; }
      }
      log(`${ds} ${code}: ${items.length} officials`);
    }
  }
  await fs.mkdir(path.join(out, 'media'), { recursive: true });
  for (const id of used) await fs.writeFile(path.join(out, asset.get(id).file), (await one('SELECT data FROM assets WHERE id=$1', [id])).data);
  await fs.writeFile(path.join(out, '.nojekyll'), '');
  log(`${answers} data files, ${files} reports, ${used.size} images`);
}
