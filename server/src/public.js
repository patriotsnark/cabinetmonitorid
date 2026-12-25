import sharp from 'sharp';
import { one, bad, notFound } from './db.js';
import { listInstitutions, institutionIndicators, meta, listOfficials, officialDetail, overview, events, periodFor, setting } from './cabinet.js';
import { officialPdf, cabinetPdf, scoresTable, toCsv, toXlsx } from './reports.js';

const ds = (req) => { const d = req.query.dataset || 'official'; if (!['official', 'sample'].includes(d)) throw bad('bad_dataset'); return d; };
const lang = (req) => (req.query.lang === 'en' ? 'en' : 'id');

export default async function (app) {
  app.addHook('onRequest', async (req, rep) => { rep.header('cache-control', 'no-cache'); });
  app.get('/health', async () => ({ ok: true, db: (await one('SELECT 1 AS ok')).ok === 1 }));
  app.get('/meta', (req) => meta(ds(req)));
  app.get('/overview', async (req) => overview(ds(req), await periodFor(ds(req), req.query.period)));
  app.get('/officials', async (req) => {
    const d = ds(req), period = await periodFor(d, req.query.period);
    const { q: search, category, sector, classification, institution, sort } = req.query;
    const items = await listOfficials({ dataset: d, period, status: req.query.status === 'former' ? 'former' : 'active', q: String(search ?? '').slice(0, 100), category, sector, classification, institution, sort });
    return { period: period.code, total: items.length, items };
  });
  app.get('/officials/:slug', (req) => officialDetail(req.params.slug, req.query.period));
  app.get('/compare', async (req) => {
    const slugs = String(req.query.slugs || '').split(',').filter(Boolean).slice(0, 4);
    if (!slugs.length) throw bad('required');
    return { items: await Promise.all(slugs.map((s) => officialDetail(s, req.query.period))) };
  });
  app.get('/events', (req) => events(ds(req)));
  app.get('/institutions', async (req) => {
    return listInstitutions(ds(req), req.query.period ? await periodFor(ds(req), req.query.period) : null);
  });
  app.get('/institutions/:code/indicators', async (req) => {
    return institutionIndicators(req.params.code);
  });
  const send = (rep, buf, mime, name) => rep.header('content-type', mime).header('content-disposition', `attachment; filename="${name}"`).send(buf);
  const limited = { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } };
  app.get('/reports/official/:slug.pdf', limited, async (req, rep) => send(rep, await officialPdf(req.params.slug, lang(req), req.query.period), 'application/pdf', `ICPM-${req.params.slug}-${lang(req)}.pdf`));
  app.get('/reports/cabinet.pdf', limited, async (req, rep) => { const p = await periodFor(ds(req), req.query.period); return send(rep, await cabinetPdf(ds(req), p, lang(req)), 'application/pdf', `ICPM-${p.code}-${lang(req)}.pdf`); });
  app.get('/reports/scores.csv', limited, async (req, rep) => { const p = await periodFor(ds(req), req.query.period); return send(rep, toCsv(await scoresTable(ds(req), p, lang(req))), 'text/csv; charset=utf-8', `ICPM-${p.code}-${lang(req)}.csv`); });
  app.get('/reports/scores.xlsx', limited, async (req, rep) => { const p = await periodFor(ds(req), req.query.period); return send(rep, await toXlsx(await scoresTable(ds(req), p, lang(req)), p.code), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `ICPM-${p.code}-${lang(req)}.xlsx`); });
  const image = async (rep, id, kind) => {
    const a = await one('SELECT mime, data FROM assets WHERE id=$1 AND kind=$2', [Number(id) || 0, kind]);
    if (!a) throw notFound();
    // The sandbox keeps an uploaded SVG from running script even when opened directly.
    return rep.header('content-type', a.mime).header('cache-control', 'public, max-age=86400, immutable').header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox").send(a.data);
  };
  app.get('/photos/:id', (req, rep) => image(rep, req.params.id, 'photo'));
  app.get('/emblems/:id', (req, rep) => image(rep, req.params.id, 'emblem'));
  app.get('/brand/logo', async (req, rep) => image(rep, await setting('logo_asset_id', 0), 'logo'));
  // Raster copy for clients that cannot draw SVG. Same proportions and colours.
  app.get('/brand/logo.png', async (req, rep) => {
    const a = await one("SELECT data FROM assets WHERE id=$1 AND kind='logo'", [await setting('logo_asset_id', 0)]);
    if (!a) throw notFound();
    return rep.header('content-type', 'image/png').send(await sharp(a.data, { density: 300 }).resize({ height: 240, width: 900, fit: 'inside' }).png().toBuffer());
  });
  // One file the Android app can hold for offline use.
  app.get('/snapshot', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const d = ds(req), period = await periodFor(d, req.query.period);
    const list = await listOfficials({ dataset: d, period });
    const details = {};
    for (const r of list) details[r.slug] = await officialDetail(r.slug, period.code);
    return { generated_at: new Date().toISOString(), meta: await meta(d), overview: await overview(d, period), officials: list, details, former: await listOfficials({ dataset: d, period, status: 'former' }), events: await events(d), institutions: await listInstitutions(d, period) };
  });
}
