import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { q, one, tx, bad, notFound, ApiError } from './db.js';
import { audit, verifyChain } from './audit.js';
import { login, closeSession, openSession, hashPassword, checkPassword, allowed } from './auth.js';
import { evaluate, frame, setting } from './cabinet.js';
import { explain } from './explain.js';
import { extractPages, DOC_TYPES } from './ingest.js';
import { analyzeDocument, polishExplanation } from './ai.js';
import { readTables, runImport, template, slugify } from './importer.js';
import { config } from './config.js';
import * as wiki from './wikimedia.js';
import { toCsv } from './reports.js';

const COOKIE = 'icpm_session';
const cookieOpts = () => ({ httpOnly: true, sameSite: 'strict', secure: config.secureCookies, path: '/', maxAge: config.sessionHours * 3600 });
const str = (v, max = 4000) => (v === undefined || v === null || v === '' ? null : String(v).trim().slice(0, max) || null);
const req_ = (v, field, max) => { const s = str(v, max); if (!s) throw bad('required', { field }); return s; };
const int = (v) => (v === undefined || v === null || v === '' ? null : Number.isInteger(Number(v)) ? Number(v) : (() => { throw bad('not_a_number'); })());
const numeric = (v, field, required) => { if (v === undefined || v === null || v === '') { if (required) throw bad('required', { field }); return null; } const n = Number(v); if (!Number.isFinite(n)) throw bad('not_a_number', { field }); return n; };
const day = (v, field, required) => { const s = str(v, 10); if (!s) { if (required) throw bad('required', { field }); return null; } if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw bad('bad_date', { field }); return s; };
const pick = (v, opts, field) => { if (!opts.includes(v)) throw bad('unknown_value', { field }); return v; };
const CATS = ['coordinating', 'minister', 'deputy', 'cabinet_level'];

const insert = (t, table, o) => t.one(`INSERT INTO ${table} (${Object.keys(o).join(',')}) VALUES (${Object.keys(o).map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(o));
const update = (t, table, id, o) => t.one(`UPDATE ${table} SET ${Object.keys(o).map((k, i) => `${k}=$${i + 2}`).join(',')} WHERE id=$1 RETURNING *`, [id, ...Object.values(o)]);
const notify = (t, role, key, params, link) => t.q('INSERT INTO notifications (role,key,params,link) VALUES ($1,$2,$3,$4)', [role, key, params, link]);

async function sourceId(t, body, dataset = 'official') {
  if (body.source_id) { const s = await t.one('SELECT id FROM sources WHERE id=$1', [int(body.source_id)]); if (!s) throw bad('unknown_value', { field: 'source_id' }); return s.id; }
  const s = body.source || {};
  const url = str(s.url, 2000);
  if (url && !/^https?:\/\//i.test(url)) throw bad('bad_url', { field: 'source_url' });
  return (await insert(t, 'sources', { title: req_(s.title, 'source_title', 500), publisher: str(s.publisher, 200), url, kind: dataset === 'sample' ? 'sample' : pick(s.kind || 'official', ['official', 'media', 'reference'], 'source_kind'), published_at: day(s.published_at, 'source_date'), accessed_at: new Date().toISOString().slice(0, 10), dataset })).id;
}
/** Two different people must be involved, unless an admin has switched the rule off. */
async function fourEyes(user, other) {
  if (other && other === user.id && (await setting('four_eyes', true))) throw new ApiError(409, 'four_eyes');
}
async function filePart(req) {
  const p = await req.file();
  if (!p) throw bad('file_required');
  let buf;
  try { buf = await p.toBuffer(); } catch { throw new ApiError(413, 'file_too_large'); }
  if (!buf.length) throw bad('file_required');
  const f = Object.fromEntries(Object.entries(p.fields).filter(([, v]) => v?.type === 'field').map(([k, v]) => [k, v.value]));
  return { buf, name: p.filename.replace(/[^\w.\- ()]/g, '_').slice(-160), fields: f };
}

export default async function (app) {
  app.decorateRequest('user', null);
  app.decorateRequest('ctx', null);
  app.addHook('onRequest', async (req, rep) => { rep.header('cache-control', 'no-store'); });

  app.post('/auth/login', { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } } }, async (req, rep) => {
    const s = await login(req.body?.email, req.body?.password);
    await tx((t) => audit(t, { user: s.user, ip: req.ip }, 'login', 'users', s.user.id));
    rep.setCookie(COOKIE, s.token, cookieOpts());
    const { id, email, name, role, must_change_password } = s.user;
    return { user: { id, email, name, role, must_change_password }, csrf: s.csrf };
  });

  app.register(async (a) => {
    a.addHook('preHandler', async (req) => {
      const { sessionUser } = await import('./auth.js');
      const u = await sessionUser(req.cookies[COOKIE]);
      if (!u) throw new ApiError(401, 'login_required');
      if (!['GET', 'HEAD'].includes(req.method) && req.headers['x-csrf-token'] !== u.csrf) throw new ApiError(403, 'bad_csrf');
      if (u.must_change_password && !['/auth/me', '/auth/password', '/auth/logout'].some((p) => req.routeOptions.url.endsWith(p))) throw new ApiError(403, 'password_change_required');
      const cap = req.routeOptions.config.cap || 'any';
      if (!allowed(u, cap)) throw new ApiError(403, 'forbidden');
      req.user = u; req.ctx = { user: u, ip: req.ip };
    });
    const R = (cap) => ({ config: { cap } });

    // ---- session ----
    a.get('/auth/me', async (req) => ({ user: { id: req.user.id, email: req.user.email, name: req.user.name, role: req.user.role, must_change_password: req.user.must_change_password }, csrf: req.user.csrf, ai: { configured: !!config.ai.key, model: config.ai.key ? config.ai.model : null } }));
    a.post('/auth/logout', async (req, rep) => { await closeSession(req.cookies[COOKIE]); rep.clearCookie(COOKIE, { path: '/' }); return { ok: true }; });
    a.post('/auth/password', async (req, rep) => {
      const u = await one('SELECT * FROM users WHERE id=$1', [req.user.id]);
      if (!(await checkPassword(req.body?.current, u.password_hash))) throw new ApiError(401, 'bad_credentials');
      const hash = await hashPassword(req.body?.next);
      await tx(async (t) => { await t.q('UPDATE users SET password_hash=$2, must_change_password=false WHERE id=$1', [u.id, hash]); await t.q('DELETE FROM sessions WHERE user_id=$1', [u.id]); await audit(t, req.ctx, 'password_change', 'users', u.id); });
      const s = await openSession(u.id);
      rep.setCookie(COOKIE, s.token, cookieOpts());
      return { ok: true, csrf: s.csrf };
    });

    // ---- users ----
    a.get('/users', R('admin'), () => q('SELECT id,email,name,role,active,last_login,created_at FROM users ORDER BY id'));
    a.post('/users', R('admin'), async (req) => {
      const b = req.body, email = req_(b.email, 'email', 200).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw bad('bad_email');
      const o = { email, name: req_(b.name, 'name', 200), role: pick(b.role, ['admin', 'analyst', 'verifier'], 'role'), password_hash: await hashPassword(b.password), must_change_password: true };
      return tx(async (t) => { const { password_hash, ...u } = await insert(t, 'users', o); await audit(t, req.ctx, 'create', 'users', u.id, null, u); return u; });
    });
    a.patch('/users/:id', R('admin'), async (req) => tx(async (t) => {
      const before = await t.one('SELECT id,email,name,role,active FROM users WHERE id=$1 FOR UPDATE', [int(req.params.id)]);
      if (!before) throw notFound();
      const o = {};
      if (req.body.role) o.role = pick(req.body.role, ['admin', 'analyst', 'verifier'], 'role');
      if (typeof req.body.active === 'boolean') o.active = req.body.active;
      if (req.body.name) o.name = str(req.body.name, 200);
      if (!Object.keys(o).length) throw bad('nothing_to_change');
      const losesAdmin = before.role === 'admin' && before.active && (o.active === false || (o.role && o.role !== 'admin'));
      if (losesAdmin && (await t.one("SELECT count(*) n FROM users WHERE role='admin' AND active AND id<>$1", [before.id])).n === 0) throw new ApiError(409, 'last_admin');
      const { password_hash, ...after } = await update(t, 'users', before.id, o);
      if (o.active === false) await t.q('DELETE FROM sessions WHERE user_id=$1', [before.id]);
      await audit(t, req.ctx, 'update', 'users', before.id, before, after);
      return after;
    }));

    // ---- dashboard ----
    a.get('/summary', async () => ({
      queue: await one(`SELECT (SELECT count(*) FROM indicator_values WHERE status='pending') AS values, (SELECT count(*) FROM official_facts WHERE status='pending') AS facts, (SELECT count(*) FROM lhkpn WHERE status='pending') AS lhkpn,
        (SELECT count(*) FROM commitments WHERE status='pending') AS commitments, (SELECT count(*) FROM findings WHERE status='pending') AS findings, (SELECT count(*) FROM ai_items WHERE status='pending') AS ai_items,
        (SELECT count(*) FROM appointments a JOIN officials o ON o.id=a.official_id WHERE a.status='pending' AND o.dataset='official') AS appointments,
        (SELECT count(*) FROM officials WHERE party_status='pending' AND party IS NOT NULL) AS party, (SELECT count(*) FROM officials WHERE bio_status='pending' AND bio_id IS NOT NULL) AS bio,
        (SELECT count(*) FROM assessments WHERE status='submitted') AS submitted, (SELECT count(*) FROM assessments WHERE status='approved') AS approved`),
      photos: await one("SELECT count(*) AS total, count(photo_asset_id) AS uploaded FROM officials WHERE dataset='official' AND EXISTS (SELECT 1 FROM appointments a WHERE a.official_id=officials.id AND a.end_date IS NULL)"),
      logo: !!(await setting('logo_asset_id', null)),
      recent: await q('SELECT at, user_email, action, entity, entity_id FROM audit_log ORDER BY id DESC LIMIT 8'),
    }));
    a.get('/notifications', async (req) => q(`SELECT n.*, EXISTS (SELECT 1 FROM notification_reads r WHERE r.notification_id=n.id AND r.user_id=$1) AS read FROM notifications n WHERE n.role=$2 OR $2='admin' ORDER BY n.id DESC LIMIT 50`, [req.user.id, req.user.role]));
    a.post('/notifications/read', async (req) => { await q(`INSERT INTO notification_reads SELECT id, $1 FROM notifications WHERE role=$2 OR $2='admin' ON CONFLICT DO NOTHING`, [req.user.id, req.user.role]); return { ok: true }; });

    // ---- lookups ----
    a.get('/lookups', async () => ({
      institutions: await q('SELECT id, code, name_id, name_en, dataset FROM institutions WHERE active ORDER BY dataset, id'),
      officials: await q('SELECT o.id, o.slug, o.full_name, o.dataset, EXISTS(SELECT 1 FROM appointments a WHERE a.official_id=o.id AND a.end_date IS NULL) AS active FROM officials o ORDER BY o.full_name'),
      periods: await q('SELECT * FROM periods ORDER BY dataset, start_date DESC'),
      indicators: await q('SELECT id, code, criterion_code, name_id, name_en, unit_id, unit_en, method, params, scheme FROM indicators ORDER BY id'),
      sources: await q('SELECT id, title, publisher, url, kind, dataset FROM sources ORDER BY id DESC LIMIT 500'),
    }));

    // ---- officials and appointments ----
    a.get('/officials', async () => q(`SELECT o.id, o.slug, o.full_name, o.dataset, o.party, o.party_status, o.bio_id, o.bio_en, o.bio_status, o.photo_asset_id, o.photo_verified, o.photo_credit, o.photo_source_url, o.roster_note_id, o.roster_note_en,
      (SELECT json_agg(json_build_object('id',a.id,'title_id',a.title_id,'title_en',a.title_en,'category',a.category,'institution_id',a.institution_id,'start_date',a.start_date,'end_date',a.end_date,'status',a.status,'decree',a.decree) ORDER BY a.end_date IS NULL DESC, a.start_date DESC) FROM appointments a WHERE a.official_id=o.id) AS appointments
      FROM officials o ORDER BY o.dataset, o.full_name`));
    a.post('/officials', R('edit'), async (req) => tx(async (t) => {
      const b = req.body, name = req_(b.full_name, 'full_name', 200), slug = slugify(name);
      if (await t.one('SELECT 1 FROM officials WHERE slug=$1', [slug])) throw new ApiError(409, 'already_exists');
      const inst = await t.one('SELECT * FROM institutions WHERE id=$1', [int(b.institution_id)]);
      if (!inst) throw bad('unknown_value', { field: 'institution_id' });
      const sid = await sourceId(t, b, inst.dataset);
      const o = await insert(t, 'officials', { slug, full_name: name, dataset: inst.dataset });
      await insert(t, 'appointments', { official_id: o.id, institution_id: inst.id, category: pick(b.category, CATS, 'category'), title_id: req_(b.title_id, 'title_id', 300), title_en: req_(b.title_en, 'title_en', 300), start_date: day(b.start_date, 'start_date', true), decree: str(b.decree, 200), source_id: sid });
      await audit(t, req.ctx, 'create', 'officials', o.id, null, { ...o, title: b.title_id });
      return o;
    }));
    a.patch('/officials/:id', R('edit'), async (req) => tx(async (t) => {
      const before = await t.one('SELECT * FROM officials WHERE id=$1 FOR UPDATE', [int(req.params.id)]);
      if (!before) throw notFound();
      const b = req.body, o = { updated_at: new Date() };
      if (b.full_name !== undefined) o.full_name = req_(b.full_name, 'full_name', 200);
      if (b.bio_id !== undefined || b.bio_en !== undefined) { o.bio_id = req_(b.bio_id, 'bio_id'); o.bio_en = req_(b.bio_en, 'bio_en'); o.bio_source_id = await sourceId(t, b, before.dataset); o.bio_status = 'pending'; }
      if (b.party !== undefined) { o.party = str(b.party, 100); o.party_status = 'pending'; o.party_source_id = await sourceId(t, b, before.dataset); }
      if (b.roster_note_id !== undefined) { o.roster_note_id = str(b.roster_note_id); o.roster_note_en = str(b.roster_note_en) ?? o.roster_note_id; }
      const after = await update(t, 'officials', before.id, o);
      await audit(t, req.ctx, 'update', 'officials', before.id, before, after);
      return after;
    }));
    a.post('/officials/:id/photo', R('edit'), async (req) => {
      const { buf, name, fields } = await filePart(req);
      const o = await one('SELECT * FROM officials WHERE id=$1', [int(req.params.id)]);
      if (!o) throw notFound();
      if (o.dataset === 'sample') throw bad('sample_photo_blocked');
      const source = req_(fields.source_url, 'photo_source_url', 2000);
      if (!/^https?:\/\//i.test(source)) throw bad('bad_url', { field: 'photo_source_url' });
      if (fields.genuine !== 'true') throw bad('photo_confirmation_required');
      return storePhoto(req, o, { buf, name, source, credit: str(fields.credit, 200), focus_x: fields.focus_x, focus_y: fields.focus_y });
    });
    async function storePhoto(req, o, { buf, name, source, credit, license = null, focus_x, focus_y, minW = 400, minH = 500 }) {
      let m; try { m = await sharp(buf).metadata(); } catch { throw bad('unreadable_image'); }
      if (!['jpeg', 'png', 'webp'].includes(m.format)) throw bad('unreadable_image');
      const turned = (m.orientation ?? 1) >= 5, w = turned ? m.height : m.width, h = turned ? m.width : m.height;
      if (w < minW || h < minH) throw bad('photo_too_small', { width: w, height: h });
      // One consistent 4:5 portrait. Crop position comes from the editor, no filters are applied.
      const fx = Math.min(1, Math.max(0, Number(focus_x ?? 0.5))), fy = Math.min(1, Math.max(0, Number(focus_y ?? 0.2)));
      const cw = Math.min(w, Math.floor(h * 0.8)), ch = Math.min(h, Math.floor(w / 0.8));
      const out = await sharp(buf).rotate().extract({ left: Math.round((w - cw) * fx), top: Math.round((h - ch) * fy), width: cw, height: ch }).flatten({ background: '#fff' }).resize(800, 1000).jpeg({ quality: 90, mozjpeg: true }).toBuffer({ resolveWithObject: true });
      return tx(async (t) => {
        const as = await insert(t, 'assets', { kind: 'photo', mime: 'image/jpeg', data: out.data, width: out.info.width, height: out.info.height, sha256: createHash('sha256').update(out.data).digest('hex'), original_name: name, created_by: req.user.id });
        const after = await update(t, 'officials', o.id, { photo_asset_id: as.id, photo_credit: credit, photo_license: license, photo_source_url: source, photo_verified: false, updated_at: new Date() });
        await audit(t, req.ctx, 'photo_upload', 'officials', o.id, { photo_asset_id: o.photo_asset_id }, { photo_asset_id: as.id, source, credit: after.photo_credit });
        await notify(t, 'verifier', 'photo_pending', { name: o.full_name }, '/admin/pejabat');
        return { photo_asset_id: as.id };
      });
    }

    // ---- Wikimedia Commons: search, then import what a person has ticked ----
    a.get('/wikimedia/missing', async (req) => (req.query.kind === 'emblem'
      ? q("SELECT id, name_id AS name FROM institutions WHERE dataset='official' AND active AND emblem_asset_id IS NULL ORDER BY id")
      : q("SELECT id, full_name AS name FROM officials o WHERE dataset='official' AND photo_asset_id IS NULL AND EXISTS (SELECT 1 FROM appointments a WHERE a.official_id=o.id AND a.end_date IS NULL) ORDER BY id")));
    a.post('/wikimedia/search', R('edit'), async (req) => {
      const kind = pick(req.body.kind, ['photo', 'emblem'], 'kind'), ids = (req.body.ids ?? []).map(int).slice(0, 200);
      const rows = kind === 'photo' ? await q("SELECT id, full_name AS name FROM officials WHERE id=ANY($1) AND dataset='official'", [ids]) : await q("SELECT id, name_id AS name FROM institutions WHERE id=ANY($1) AND dataset='official'", [ids]);
      const hits = new Map((await wiki.search(rows.map((r) => r.name), kind)).map((h) => [h.name, h]));
      return rows.map((r) => ({ ...r, hit: hits.has(r.name) ? (({ url, name, ...h }) => h)(hits.get(r.name)) : null }));
    });
    a.get('/wikimedia/thumb', R('edit'), async (req, rep) => {
      const x = await wiki.download(req.query.file);
      return rep.header('content-type', 'image/jpeg').header('cache-control', 'private, max-age=600').send(await sharp(x.buf).flatten({ background: '#fff' }).resize(240, 300, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer());
    });
    a.post('/wikimedia/import', R('edit'), async (req) => {
      const kind = pick(req.body.kind, ['photo', 'emblem', 'logo'], 'kind');
      if (req.body.confirmed !== true) throw bad('photo_confirmation_required');
      if (kind === 'logo' && req.user.role !== 'admin') throw new ApiError(403, 'forbidden');
      const x = await wiki.download(req.body.file);
      if (kind === 'photo') {
        const o = await one("SELECT * FROM officials WHERE id=$1 AND dataset='official'", [int(req.body.id)]);
        if (!o) throw notFound();
        return storePhoto(req, o, { buf: x.buf, name: x.file, source: x.page_url, credit: str(x.credit, 200), license: x.license, focus_y: 0.05, minW: 240, minH: 300 });
      }
      let m; try { m = await sharp(x.buf).metadata(); } catch { throw bad('unreadable_image'); }
      const mime = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' }[m.format];
      if (!mime) throw bad('unreadable_image');
      return tx(async (t) => { // logos are kept byte for byte
        const as = await insert(t, 'assets', { kind, mime, data: x.buf, width: m.width, height: m.height, sha256: createHash('sha256').update(x.buf).digest('hex'), original_name: x.file, created_by: req.user.id });
        if (kind === 'logo') { await put(t, 'logo_asset_id', as.id); await put(t, 'logo_credit', { credit: x.credit, source: x.page_url }); }
        else if (!(await update(t, 'institutions', int(req.body.id), { emblem_asset_id: as.id, emblem_credit: str(x.credit, 200), emblem_source_url: x.page_url }))) throw notFound();
        await audit(t, req.ctx, 'logo_upload', kind === 'logo' ? 'settings' : 'institutions', kind === 'logo' ? 'logo_asset_id' : int(req.body.id), null, { asset: as.id, file: x.file, license: x.license });
        return { asset_id: as.id };
      });
    });
    a.post('/officials/:id/photo/verify', R('review'), async (req) => tx(async (t) => {
      const o = await t.one('SELECT o.id, o.photo_asset_id, a.created_by FROM officials o JOIN assets a ON a.id=o.photo_asset_id WHERE o.id=$1', [int(req.params.id)]);
      if (!o) throw notFound();
      await fourEyes(req.user, o.created_by);
      await t.q('UPDATE officials SET photo_verified=true WHERE id=$1', [o.id]);
      await audit(t, req.ctx, 'photo_verify', 'officials', o.id, null, { photo_asset_id: o.photo_asset_id });
      return { ok: true };
    }));
    a.delete('/officials/:id/photo', R('edit'), async (req) => tx(async (t) => {
      const o = await t.one('SELECT id, photo_asset_id FROM officials WHERE id=$1', [int(req.params.id)]);
      if (!o) throw notFound();
      await t.q('UPDATE officials SET photo_asset_id=NULL, photo_verified=false, photo_credit=NULL, photo_source_url=NULL WHERE id=$1', [o.id]);
      await audit(t, req.ctx, 'photo_remove', 'officials', o.id, o, null);
      return { ok: true };
    }));
    a.patch('/appointments/:id', R('edit'), async (req) => tx(async (t) => {
      const before = await t.one('SELECT * FROM appointments WHERE id=$1 FOR UPDATE', [int(req.params.id)]);
      if (!before) throw notFound();
      const b = req.body, o = { status: 'pending' };
      for (const k of ['title_id', 'title_en']) if (b[k] !== undefined) o[k] = req_(b[k], k, 300);
      if (b.start_date !== undefined) o.start_date = day(b.start_date, 'start_date', true);
      if (b.decree !== undefined) o.decree = str(b.decree, 200);
      if (b.source || b.source_id) o.source_id = await sourceId(t, b);
      const after = await update(t, 'appointments', before.id, o);
      await audit(t, req.ctx, 'update', 'appointments', before.id, before, after);
      return after;
    }));

    /** One reshuffle, applied as a whole: people leaving, people arriving, posts left empty. */
    a.post('/reshuffles', R('edit'), async (req) => tx(async (t) => {
      const b = req.body, date = day(b.event_date, 'event_date', true);
      if (!Array.isArray(b.moves) || !b.moves.length) throw bad('required', { field: 'moves' });
      const sid = await sourceId(t, b);
      const decree = str(b.decree, 200), done = [];
      const seats = new Set();
      for (const m of b.moves.filter((x) => x.type === 'end')) {
        const ap = await t.one('SELECT a.*, o.full_name FROM appointments a JOIN officials o ON o.id=a.official_id WHERE a.id=$1 AND a.end_date IS NULL FOR UPDATE OF a', [int(m.appointment_id)]);
        if (!ap) throw bad('unknown_value', { field: 'appointment_id' });
        if (ap.start_date && ap.start_date > date) throw bad('bad_date', { field: 'event_date' });
        await update(t, 'appointments', ap.id, { end_date: date, end_reason_id: str(m.reason_id, 500), end_reason_en: str(m.reason_en, 500) ?? str(m.reason_id, 500) });
        if (ap.category !== 'deputy') seats.add(JSON.stringify([ap.institution_id, ap.category, ap.title_id, ap.title_en]));
        done.push({ type: 'end', name: ap.full_name, title: ap.title_id });
      }
      for (const m of b.moves.filter((x) => x.type === 'appoint')) {
        const inst = await t.one('SELECT * FROM institutions WHERE id=$1', [int(m.institution_id)]);
        if (!inst) throw bad('unknown_value', { field: 'institution_id' });
        let o = m.official_id ? await t.one('SELECT * FROM officials WHERE id=$1', [int(m.official_id)]) : null;
        if (!o) {
          const name = req_(m.full_name, 'full_name', 200), slug = slugify(name);
          o = await t.one('SELECT * FROM officials WHERE slug=$1', [slug]) ?? await insert(t, 'officials', { slug, full_name: name, dataset: inst.dataset });
        }
        const category = pick(m.category, CATS, 'category');
        if (category !== 'deputy' && await t.one("SELECT 1 FROM appointments WHERE institution_id=$1 AND category=$2 AND end_date IS NULL AND status<>'rejected'", [inst.id, category])) throw new ApiError(409, 'seat_taken', { institution: inst.name_id });
        const primary = !(await t.one('SELECT 1 FROM appointments WHERE official_id=$1 AND end_date IS NULL', [o.id]));
        await insert(t, 'appointments', { official_id: o.id, institution_id: inst.id, category, title_id: req_(m.title_id, 'title_id', 300), title_en: req_(m.title_en, 'title_en', 300), start_date: date, decree, source_id: sid, is_primary: primary });
        await t.q('UPDATE vacancies SET filled_at=$3 WHERE institution_id=$1 AND category=$2 AND filled_at IS NULL', [inst.id, category, date]);
        for (const s of seats) { const [i, c] = JSON.parse(s); if (i === inst.id && c === category) seats.delete(s); }
        done.push({ type: 'appoint', name: o.full_name, title: m.title_id });
      }
      for (const s of seats) {
        const [i, c, ti, te] = JSON.parse(s);
        await insert(t, 'vacancies', { institution_id: i, category: c, title_id: ti, title_en: te, since: date, source_id: sid });
        done.push({ type: 'vacant', title: ti });
      }
      const ev = await insert(t, 'cabinet_events', { event_date: date, title_id: req_(b.title_id, 'title_id', 300), title_en: req_(b.title_en, 'title_en', 300), detail_id: str(b.detail_id), detail_en: str(b.detail_en) ?? str(b.detail_id), decree, source_id: sid });
      await audit(t, req.ctx, 'reshuffle', 'cabinet_events', ev.id, null, { ...ev, moves: done });
      await notify(t, 'verifier', 'reshuffle', { title: ev.title_id }, '/admin/tinjau');
      return { event: ev, applied: done };
    }));

    // ---- evidence ----
    a.post('/values', R('edit'), async (req) => tx(async (t) => {
      const b = req.body, period = await t.one('SELECT * FROM periods WHERE id=$1', [int(b.period_id)]);
      if (!period) throw bad('unknown_value', { field: 'period_id' });
      if (period.status === 'closed') throw new ApiError(409, 'period_closed');
      const official = int(b.official_id);
      const v = await insert(t, 'indicator_values', { indicator_id: int(b.indicator_id) ?? req_(null, 'indicator_id'), institution_id: int(b.institution_id) ?? req_(null, 'institution_id'), official_id: official, scope: official ? 'individual' : pick(b.scope || 'all', ['all', 'head'], 'scope'), period_id: period.id, baseline: numeric(b.baseline, 'baseline'), target: numeric(b.target, 'target'), actual: numeric(b.actual, 'actual', true), page: int(b.page), quote: str(b.quote, 1000), note_id: str(b.note_id), note_en: str(b.note_en), source_id: await sourceId(t, b, period.dataset), created_by: req.user.id });
      await audit(t, req.ctx, 'create', 'indicator_values', v.id, null, v);
      return v;
    }));
    a.post('/facts', R('edit'), async (req) => tx(async (t) => {
      const b = req.body;
      const v = await insert(t, 'official_facts', { official_id: int(b.official_id) ?? req_(null, 'official_id'), kind: pick(b.kind, ['education', 'career', 'public_position', 'political', 'business'], 'kind'), title_id: req_(b.title_id, 'title_id', 500), title_en: req_(b.title_en, 'title_en', 500), organization: str(b.organization, 300), degree: str(b.degree, 100), field: str(b.field, 200), year_start: str(b.year_start, 10), year_end: str(b.year_end, 10), source_id: await sourceId(t, b), created_by: req.user.id });
      await audit(t, req.ctx, 'create', 'official_facts', v.id, null, v);
      return v;
    }));
    a.post('/lhkpn', R('edit'), async (req) => tx(async (t) => {
      const b = req.body, o = { official_id: int(b.official_id) ?? req_(null, 'official_id'), report_year: int(b.report_year) ?? req_(null, 'report_year'), report_date: day(b.report_date, 'report_date'), report_type: str(b.report_type, 100) };
      for (const k of ['land_buildings', 'vehicles', 'other_movable', 'securities', 'cash', 'other_assets']) o[k] = numeric(b[k], k);
      o.total_assets = numeric(b.total_assets, 'total_assets'); o.liabilities = numeric(b.liabilities, 'liabilities'); o.net_reported = numeric(b.net_reported, 'net_reported'); o.rounded = b.rounded === true || b.rounded === 'on';
      if (o.total_assets === null && o.net_reported === null) throw bad('required', { field: 'total_assets' });
      if (await t.one('SELECT 1 FROM lhkpn WHERE official_id=$1 AND report_year=$2 AND report_date IS NOT DISTINCT FROM $3::date', [o.official_id, o.report_year, o.report_date])) throw new ApiError(409, 'already_exists');
      const v = await insert(t, 'lhkpn', { ...o, source_id: await sourceId(t, b), created_by: req.user.id });
      await audit(t, req.ctx, 'create', 'lhkpn', v.id, null, v);
      return v;
    }));
    a.post('/commitments', R('edit'), async (req) => tx(async (t) => {
      const b = req.body;
      const v = await insert(t, 'commitments', { institution_id: int(b.institution_id) ?? req_(null, 'institution_id'), official_id: int(b.official_id), title_id: req_(b.title_id, 'title_id', 500), title_en: req_(b.title_en, 'title_en', 500), made_on: day(b.made_on, 'made_on'), due_on: day(b.due_on, 'due_on'), progress: pick(b.progress || 'not_started', ['not_started', 'in_progress', 'delivered', 'overdue', 'cancelled'], 'progress'), source_id: await sourceId(t, b), created_by: req.user.id });
      await audit(t, req.ctx, 'create', 'commitments', v.id, null, v);
      return v;
    }));
    a.patch('/commitments/:id', R('edit'), async (req) => tx(async (t) => {
      const before = await t.one('SELECT * FROM commitments WHERE id=$1 FOR UPDATE', [int(req.params.id)]);
      if (!before) throw notFound();
      const after = await update(t, 'commitments', before.id, { progress: pick(req.body.progress, ['not_started', 'in_progress', 'delivered', 'overdue', 'cancelled'], 'progress'), source_id: await sourceId(t, req.body), status: 'pending', created_by: req.user.id, verified_by: null });
      await audit(t, req.ctx, 'update', 'commitments', before.id, before, after);
      return after;
    }));
    a.post('/findings', R('edit'), async (req) => tx(async (t) => {
      const b = req.body;
      const v = await insert(t, 'findings', { official_id: int(b.official_id), institution_id: int(b.institution_id) ?? req_(null, 'institution_id'), period_id: int(b.period_id) ?? req_(null, 'period_id'), kind: pick(b.kind, ['achievement', 'weakness'], 'kind'), text_id: req_(b.text_id, 'text_id'), text_en: req_(b.text_en, 'text_en'), source_id: await sourceId(t, b), created_by: req.user.id });
      await audit(t, req.ctx, 'create', 'findings', v.id, null, v);
      return v;
    }));

    // ---- review queue ----
    const S = "(SELECT json_build_object('title',s.title,'publisher',s.publisher,'url',s.url,'kind',s.kind,'document_id',s.document_id) FROM sources s WHERE s.id=x.source_id) AS source, (SELECT name FROM users WHERE id=x.created_by) AS created_by_name";
    const QUEUES = {
      values: `SELECT x.*, i.code, i.name_id, i.name_en, i.unit_id, i.unit_en, i.method, i.params, n.name_id AS inst_id, n.name_en AS inst_en, o.full_name, p.name_id AS period_id_name, p.name_en AS period_en_name, p.dataset, ${S} FROM indicator_values x JOIN indicators i ON i.id=x.indicator_id JOIN institutions n ON n.id=x.institution_id JOIN periods p ON p.id=x.period_id LEFT JOIN officials o ON o.id=x.official_id WHERE x.status=$1 ORDER BY x.id LIMIT 5000`,
      facts: `SELECT x.*, o.full_name, ${S} FROM official_facts x JOIN officials o ON o.id=x.official_id WHERE x.status=$1 ORDER BY x.id LIMIT 5000`,
      lhkpn: `SELECT x.*, o.full_name, ${S} FROM lhkpn x JOIN officials o ON o.id=x.official_id WHERE x.status=$1 ORDER BY x.id LIMIT 5000`,
      commitments: `SELECT x.*, n.name_id AS inst_id, n.name_en AS inst_en, o.full_name, ${S} FROM commitments x JOIN institutions n ON n.id=x.institution_id LEFT JOIN officials o ON o.id=x.official_id WHERE x.status=$1 ORDER BY x.id LIMIT 5000`,
      findings: `SELECT x.*, n.name_id AS inst_id, n.name_en AS inst_en, o.full_name, ${S} FROM findings x JOIN institutions n ON n.id=x.institution_id LEFT JOIN officials o ON o.id=x.official_id WHERE x.status=$1 ORDER BY x.id LIMIT 5000`,
      appointments: `SELECT x.*, o.full_name, n.name_id AS inst_id, n.name_en AS inst_en, o.roster_note_id, o.roster_note_en, (SELECT json_build_object('title',s.title,'publisher',s.publisher,'url',s.url,'kind',s.kind) FROM sources s WHERE s.id=x.source_id) AS source FROM appointments x JOIN officials o ON o.id=x.official_id JOIN institutions n ON n.id=x.institution_id WHERE x.status=$1 AND o.dataset='official' ORDER BY x.id LIMIT 5000`,
      party: `SELECT x.id, x.full_name, x.party, (SELECT json_build_object('title',s.title,'publisher',s.publisher,'url',s.url,'kind',s.kind) FROM sources s WHERE s.id=x.party_source_id) AS source FROM officials x WHERE x.party IS NOT NULL AND x.party_status=$1 ORDER BY x.id LIMIT 5000`,
      bio: `SELECT x.id, x.full_name, x.bio_id, x.bio_en, (SELECT json_build_object('title',s.title,'publisher',s.publisher,'url',s.url,'kind',s.kind) FROM sources s WHERE s.id=x.bio_source_id) AS source FROM officials x WHERE x.bio_id IS NOT NULL AND x.bio_status=$1 ORDER BY x.id LIMIT 5000`,
    };
    const TABLES = { values: 'indicator_values', facts: 'official_facts', lhkpn: 'lhkpn', commitments: 'commitments', findings: 'findings', appointments: 'appointments', party: 'officials', bio: 'officials' };
    a.get('/review/:kind', async (req) => { if (!QUEUES[req.params.kind]) throw notFound(); return q(QUEUES[req.params.kind], [pick(req.query.status || 'pending', ['draft', 'pending', 'verified', 'rejected'], 'status')]); });
    a.post('/review/:kind', R('review'), async (req) => {
      const { kind } = req.params, table = TABLES[kind];
      if (!table) throw notFound();
      const decision = pick(req.body.decision, ['verified', 'rejected'], 'decision'), ids = (req.body.ids || []).map(int);
      if (!ids.length) throw bad('required', { field: 'ids' });
      const note = decision === 'rejected' ? req_(req.body.note, 'note', 1000) : str(req.body.note, 1000);
      const col = kind === 'party' ? 'party_status' : kind === 'bio' ? 'bio_status' : 'status';
      return tx(async (t) => {
        for (const id of ids) {
          const before = await t.one(`SELECT * FROM ${table} WHERE id=$1 FOR UPDATE`, [id]);
          if (!before) throw notFound();
          if (decision === 'verified') await fourEyes(req.user, before.created_by);
          if (kind === 'values' && decision === 'verified') {
            const p = await t.one('SELECT status FROM periods WHERE id=$1', [before.period_id]);
            if (p.status === 'closed') throw new ApiError(409, 'period_closed');
            const dup = await t.one("SELECT id FROM indicator_values WHERE status='verified' AND id<>$1 AND indicator_id=$2 AND institution_id=$3 AND period_id=$4 AND scope=$5 AND coalesce(official_id,0)=coalesce($6::bigint,0)", [id, before.indicator_id, before.institution_id, before.period_id, before.scope, before.official_id]);
            if (dup) throw new ApiError(409, 'value_exists', { id: dup.id });
          }
          const o = { [col]: decision };
          if (['values', 'facts', 'lhkpn', 'commitments', 'findings'].includes(kind)) o.verified_by = req.user.id;
          if (kind === 'values') { o.verified_at = new Date(); o.review_note = note; }
          const after = await update(t, table, id, o);
          await audit(t, req.ctx, decision === 'verified' ? 'verify' : 'reject', table, id, before, { ...after, note });
          if (kind === 'values' && before.status === 'verified' && decision === 'rejected') {
            const used = await t.q("SELECT a.id, o.full_name FROM assessments a JOIN officials o ON o.id=a.official_id WHERE a.status='published' AND jsonb_path_exists(a.result, '$.criteria[*].indicators[*] ? (@.value_id == $v)', jsonb_build_object('v', $1::bigint))", [id]);
            for (const u of used) await notify(t, 'admin', 'evidence_withdrawn', { name: u.full_name }, '/admin/penilaian');
          }
        }
        return { ok: true, count: ids.length };
      });
    });

    // ---- documents and AI ----
    a.get('/documents', () => q(`SELECT d.id, d.filename, d.mime, d.size, d.created_at, d.dataset, jsonb_array_length(d.pages) AS pages, (SELECT name FROM users WHERE id=d.uploaded_by) AS uploaded_by, (SELECT count(*) FROM ai_items WHERE document_id=d.id) AS items, (SELECT count(*) FROM ai_items WHERE document_id=d.id AND status='pending') AS pending FROM documents d ORDER BY d.id DESC`));
    a.post('/documents', R('edit'), async (req) => {
      const { buf, name } = await filePart(req);
      const pages = await extractPages(buf, name), sha = createHash('sha256').update(buf).digest('hex');
      const dup = await one("SELECT id FROM documents WHERE sha256=$1 AND dataset='official'", [sha]);
      if (dup) throw new ApiError(409, 'document_exists', { id: dup.id });
      return tx(async (t) => {
        const d = await insert(t, 'documents', { filename: name, mime: DOC_TYPES[name.toLowerCase().split('.').pop()], size: buf.length, sha256: sha, data: buf, pages: JSON.stringify(pages), uploaded_by: req.user.id });
        await audit(t, req.ctx, 'upload', 'documents', d.id, null, { filename: name, sha256: sha, pages: pages.length });
        return { id: d.id, filename: name, pages: pages.length, characters: pages.reduce((s, p) => s + p.text.length, 0) };
      });
    });
    a.get('/documents/:id', async (req) => { const d = await one('SELECT id, filename, mime, size, sha256, pages, created_at FROM documents WHERE id=$1', [int(req.params.id)]); if (!d) throw notFound(); return d; });
    a.get('/documents/:id/file', async (req, rep) => { const d = await one('SELECT filename, data FROM documents WHERE id=$1', [int(req.params.id)]); if (!d) throw notFound(); return rep.header('content-type', 'application/octet-stream').header('content-disposition', `attachment; filename="${d.filename}"`).send(d.data); });
    a.post('/documents/:id/analyze', { config: { cap: 'edit', rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
      const d = await one('SELECT id, filename, pages FROM documents WHERE id=$1', [int(req.params.id)]);
      const institution = await one('SELECT * FROM institutions WHERE id=$1', [int(req.body.institution_id)]);
      const period = await one('SELECT * FROM periods WHERE id=$1', [int(req.body.period_id)]);
      if (!d) throw notFound();
      if (!institution || !period) throw bad('unknown_value', { field: institution ? 'period_id' : 'institution_id' });
      if (!d.pages.some((p) => p.text.length > 20)) throw bad('document_has_no_text');
      const indicators = (await frame()).forInstitution(institution.id);
      const r = await analyzeDocument({ pages: d.pages, indicators, institution, period });
      return tx(async (t) => {
        await t.q("DELETE FROM ai_items WHERE document_id=$1 AND institution_id=$2 AND period_id=$3 AND status='pending'", [d.id, institution.id, period.id]);
        for (const { kind, page, quote, quote_verified, ...payload } of r.items) await insert(t, 'ai_items', { document_id: d.id, institution_id: institution.id, period_id: period.id, engine: r.engine, model: r.model, kind, payload: JSON.stringify(payload), page, quote, quote_verified, created_by: req.user.id });
        await audit(t, req.ctx, 'ai_analyze', 'documents', d.id, null, { engine: r.engine, model: r.model, items: r.items.length, discarded: r.discarded, institution: institution.code, period: period.code });
        return { engine: r.engine, model: r.model, items: r.items.length, discarded: r.discarded };
      });
    });
    a.get('/ai-items', async (req) => q(`SELECT x.*, d.filename, n.name_id AS inst_id, n.name_en AS inst_en, p.name_id AS period_name_id, p.name_en AS period_name_en FROM ai_items x JOIN documents d ON d.id=x.document_id LEFT JOIN institutions n ON n.id=x.institution_id LEFT JOIN periods p ON p.id=x.period_id WHERE ($1::bigint IS NULL OR x.document_id=$1) AND x.status=$2 ORDER BY x.id LIMIT 500`, [int(req.query.document_id), req.query.status || 'pending']));
    /** Accepting a suggestion creates pending evidence. It still needs verification by someone else. */
    a.post('/ai-items/:id', R('any'), async (req) => tx(async (t) => {
      const x = await t.one('SELECT * FROM ai_items WHERE id=$1 FOR UPDATE', [int(req.params.id)]);
      if (!x) throw notFound();
      if (x.status !== 'pending') throw new ApiError(409, 'already_reviewed');
      const decision = pick(req.body.decision, ['verified', 'rejected'], 'decision'), p = { ...x.payload, ...(req.body.edits || {}) };
      let created = null;
      if (decision === 'verified' && ['indicator', 'budget', 'commitment', 'finding'].includes(x.kind)) {
        if (!x.quote_verified) throw bad('quote_not_verified');
        const doc = await t.one('SELECT filename FROM documents WHERE id=$1', [x.document_id]);
        const sid = (await t.one('SELECT id FROM sources WHERE document_id=$1', [x.document_id]))?.id ?? (await insert(t, 'sources', { title: doc.filename, kind: 'official', document_id: x.document_id, accessed_at: new Date().toISOString().slice(0, 10) })).id;
        const base = { institution_id: x.institution_id, source_id: sid, ai_item_id: x.id, created_by: req.user.id };
        if (x.kind === 'indicator' || x.kind === 'budget') {
          const ind = await t.one('SELECT id FROM indicators WHERE code=$1', [x.payload.indicator_code ?? 'B1']);
          created = ['indicator_values', await insert(t, 'indicator_values', { ...base, indicator_id: ind.id, period_id: x.period_id, scope: pick(req.body.scope || 'all', ['all', 'head'], 'scope'), actual: numeric(p.actual, 'actual', true), target: numeric(p.target, 'target'), baseline: numeric(p.baseline, 'baseline'), page: x.page, quote: x.quote, origin: 'ai' })];
        } else if (x.kind === 'commitment') created = ['commitments', await insert(t, 'commitments', { ...base, title_id: req_(p.text_id, 'text_id', 500), title_en: req_(p.text_en, 'text_en', 500), due_on: day(p.due_on, 'due_on') })];
        else created = ['findings', await insert(t, 'findings', { ...base, period_id: x.period_id, kind: pick(p.finding_kind, ['achievement', 'weakness'], 'finding_kind'), text_id: req_(p.text_id, 'text_id'), text_en: req_(p.text_en, 'text_en') })];
        await audit(t, req.ctx, 'create', created[0], created[1].id, null, created[1]);
      }
      await t.q('UPDATE ai_items SET status=$2, reviewed_by=$3, reviewed_at=now() WHERE id=$1', [x.id, decision, req.user.id]);
      await audit(t, req.ctx, decision === 'verified' ? 'ai_accept' : 'ai_reject', 'ai_items', x.id, null, { kind: x.kind, created: created && { table: created[0], id: created[1].id } });
      return { ok: true, created: created ? { table: created[0], id: created[1].id } : null };
    }));

    // ---- import ----
    a.get('/import/template.xlsx', async (req, rep) => rep.header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('content-disposition', 'attachment; filename="ICPM-import-template.xlsx"').send(await template()));
    a.post('/import', R('edit'), async (req) => {
      const { buf, name, fields } = await filePart(req);
      return runImport(await readTables(buf, name, fields.type), { ctx: req.ctx, dryRun: fields.commit !== 'true' });
    });

    // ---- assessments ----
    a.get('/assessments', async (req) => q(`SELECT a.id, a.revision, a.status, a.overall, a.classification, a.completeness, a.explanation_id, a.explanation_en, a.explanation_engine, a.result, a.review_note, a.created_at, a.published_at, o.full_name, o.slug, p.code AS period, p.name_id AS period_name_id, p.name_en AS period_name_en, p.dataset, (SELECT name FROM users WHERE id=a.submitted_by) AS submitted_by, (SELECT name FROM users WHERE id=a.approved_by) AS approved_by
      FROM assessments a JOIN officials o ON o.id=a.official_id JOIN periods p ON p.id=a.period_id WHERE a.period_id=$1 AND a.status<>'superseded' ORDER BY o.full_name, a.revision DESC`, [int(req.query.period_id)]));
    a.post('/assessments/compute', R('edit'), async (req) => {
      const period = await one('SELECT * FROM periods WHERE id=$1', [int(req.body.period_id)]);
      if (!period) throw bad('unknown_value', { field: 'period_id' });
      if (period.status === 'closed') throw new ApiError(409, 'period_closed');
      return computeDrafts(period, req.body.official_ids?.length ? req.body.official_ids.map(int) : null, req.ctx);
    });
    const step = (action, cap, from, to, extra) => a.post(`/assessments/:id/${action}`, R(cap), async (req) => tx(async (t) => {
      const x = await t.one('SELECT * FROM assessments WHERE id=$1 FOR UPDATE', [int(req.params.id)]);
      if (!x) throw notFound();
      if (!from.includes(x.status)) throw new ApiError(409, 'wrong_state', { status: x.status });
      const o = { status: to, ...(await extra?.(t, req, x)) };
      const after = await update(t, 'assessments', x.id, o);
      await audit(t, req.ctx, action, 'assessments', x.id, { status: x.status }, { status: to, overall: after.overall, classification: after.classification, note: after.review_note });
      return { id: x.id, status: to };
    }));
    step('submit', 'edit', ['draft', 'returned'], 'submitted', async (t, req, x) => { await notify(t, 'verifier', 'assessment_submitted', { id: x.id }, '/admin/penilaian'); return { submitted_by: req.user.id, submitted_at: new Date(), review_note: null }; });
    step('return', 'review', ['submitted', 'approved'], 'returned', async (t, req) => { await notify(t, 'analyst', 'assessment_returned', { note: str(req.body?.note, 300) }, '/admin/penilaian'); return { review_note: req_(req.body?.note, 'note', 1000) }; });
    step('approve', 'review', ['submitted'], 'approved', async (t, req, x) => { await fourEyes(req.user, x.submitted_by); return { approved_by: req.user.id, approved_at: new Date() }; });
    step('publish', 'review', ['approved'], 'published', async (t, req, x) => {
      const ids = x.result.criteria.flatMap((c) => c.indicators.map((i) => i.value_id)).filter(Boolean);
      const ok = ids.length ? (await t.one("SELECT count(*) n FROM indicator_values WHERE id=ANY($1) AND status='verified'", [ids])).n : 0;
      if (ok !== ids.length) throw new ApiError(409, 'evidence_changed');
      await t.q("UPDATE assessments SET status='superseded' WHERE official_id=$1 AND period_id=$2 AND status='published'", [x.official_id, x.period_id]);
      return { published_by: req.user.id, published_at: new Date() };
    });
    a.post('/assessments/:id/polish', R('edit'), async (req) => {
      const x = await one('SELECT * FROM assessments WHERE id=$1', [int(req.params.id)]);
      if (!x) throw notFound();
      if (!['draft', 'returned'].includes(x.status)) throw new ApiError(409, 'wrong_state', { status: x.status });
      const o = await polishExplanation({ id: x.explanation_id, en: x.explanation_en });
      return tx(async (t) => { await update(t, 'assessments', x.id, { explanation_id: o.id, explanation_en: o.en, explanation_engine: config.ai.model }); await audit(t, req.ctx, 'ai_polish', 'assessments', x.id, { id: x.explanation_id, en: x.explanation_en }, o); return o; });
    });

    // ---- periods, settings, logo ----
    a.post('/periods', R('admin'), async (req) => tx(async (t) => {
      const b = req.body;
      const p = await insert(t, 'periods', { code: req_(b.code, 'code', 20), name_id: req_(b.name_id, 'name_id', 100), name_en: req_(b.name_en, 'name_en', 100), start_date: day(b.start_date, 'start_date', true), end_date: day(b.end_date, 'end_date', true) });
      await audit(t, req.ctx, 'create', 'periods', p.id, null, p); return p;
    }));
    a.patch('/periods/:id', R('admin'), async (req) => tx(async (t) => {
      const before = await t.one('SELECT * FROM periods WHERE id=$1', [int(req.params.id)]);
      if (!before) throw notFound();
      const after = await update(t, 'periods', before.id, { ...(req.body.status ? { status: pick(req.body.status, ['open', 'closed'], 'status') } : {}), ...(req.body.scheme ? { scheme: pick(req.body.scheme, ['core', 'proxy'], 'scheme') } : {}) });
      await audit(t, req.ctx, 'update', 'periods', before.id, before, after); return after;
    }));
    a.get('/settings', async () => Object.fromEntries((await q('SELECT key, value FROM settings')).map((r) => [r.key, r.value])));
    const put = (t, k, v) => t.q('INSERT INTO settings (key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=now()', [k, JSON.stringify(v)]);
    a.patch('/settings', R('admin'), async (req) => {
      const o = {};
      for (const k of ['four_eyes', 'sample_enabled', 'show_pending', 'show_provisional']) if (typeof req.body[k] === 'boolean') o[k] = req.body[k];
      if (req.body.roster_checked_on) o.roster_checked_on = day(req.body.roster_checked_on, 'roster_checked_on');
      if (!Object.keys(o).length) throw bad('nothing_to_change');
      await tx(async (t) => { const before = {}; for (const k in o) { before[k] = (await t.one('SELECT value FROM settings WHERE key=$1', [k]))?.value ?? null; await put(t, k, o[k]); } await audit(t, req.ctx, 'update', 'settings', null, before, o); });
      return o;
    });
    a.post('/settings/logo', R('admin'), async (req) => {
      const { buf, name } = await filePart(req);
      let m; try { m = await sharp(buf).metadata(); } catch { throw bad('unreadable_image'); }
      const mime = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' }[m.format];
      if (!mime) throw bad('unreadable_image');
      if (buf.length > 2 * 1024 * 1024) throw new ApiError(413, 'file_too_large');
      return tx(async (t) => { // stored byte for byte, never resized or recoloured
        const as = await insert(t, 'assets', { kind: 'logo', mime, data: buf, width: m.width, height: m.height, sha256: createHash('sha256').update(buf).digest('hex'), original_name: name, created_by: req.user.id });
        const before = (await t.one("SELECT value FROM settings WHERE key='logo_asset_id'"))?.value ?? null;
        await put(t, 'logo_asset_id', as.id);
        await audit(t, req.ctx, 'logo_upload', 'settings', 'logo_asset_id', { logo_asset_id: before }, { logo_asset_id: as.id, sha256: as.sha256, name });
        return { logo_asset_id: as.id, width: m.width, height: m.height };
      });
    });
    a.delete('/settings/logo', R('admin'), async (req) => tx(async (t) => { await t.q("DELETE FROM settings WHERE key='logo_asset_id'"); await audit(t, req.ctx, 'logo_remove', 'settings', 'logo_asset_id'); return { ok: true }; }));

    // ---- audit ----
    a.get('/audit', async (req) => q(`SELECT id, at, user_email, action, entity, entity_id, before, after, ip, hash FROM audit_log WHERE ($1::text IS NULL OR entity=$1) AND ($2::bigint IS NULL OR id < $2) ORDER BY id DESC LIMIT 100`, [str(req.query.entity), int(req.query.before)]));
    a.get('/audit/verify', () => verifyChain());
    a.get('/audit.csv', R('admin'), async (req, rep) => {
      const rows = await q('SELECT id, at, user_email, action, entity, entity_id, hash FROM audit_log ORDER BY id');
      return rep.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', 'attachment; filename="ICPM-audit.csv"').send(toCsv({ head: ['id', 'at', 'user', 'action', 'entity', 'entity_id', 'hash'], rows: rows.map((r) => [r.id, r.at.toISOString(), r.user_email, r.action, r.entity, r.entity_id, r.hash]) }));
    });
  });
}

/** Recompute drafts from verified evidence. Published results are never overwritten: a new revision is made. */
export async function computeDrafts(period, officialIds, ctx) {
  const f = await frame(period.scheme), res = await evaluate({ period, officialIds, f });
  const names = new Map((await q('SELECT id, name_id, name_en FROM institutions')).map((i) => [i.id, i]));
  // Serving members only. People who left keep their published history but get no new assessments.
  const active = new Set((await q("SELECT DISTINCT official_id FROM appointments WHERE status<>'rejected' AND end_date IS NULL")).map((r) => r.official_id));
  return tx(async (t) => {
    let created = 0, updated = 0, unchanged = 0;
    for (const [oid, r] of res) {
      if (!active.has(oid) || !r.institution_id) continue;
      const o = await t.one('SELECT full_name FROM officials WHERE id=$1', [oid]);
      const x = explain({ name: o.full_name, period, result: r, criteria: f.criteria, indicators: f.forInstitution(r.institution_id), institution: names.get(r.institution_id) });
      const row = { overall: r.overall, classification: r.classification, completeness: r.completeness, result: JSON.stringify(r), explanation_id: x.id, explanation_en: x.en, explanation_engine: 'template', methodology_version: r.methodology_version };
      const last = await t.one('SELECT * FROM assessments WHERE official_id=$1 AND period_id=$2 ORDER BY revision DESC LIMIT 1', [oid, period.id]);
      const sig = (v) => JSON.stringify([v.overall, v.completeness, v.criteria.map((c) => c.indicators.map((i) => [i.value_id, i.score]))]);
      if (last && sig(last.result) === sig(r)) { unchanged++; continue; }
      if (last && ['draft', 'returned', 'submitted', 'approved'].includes(last.status)) { await update(t, 'assessments', last.id, { ...row, status: 'draft', submitted_by: null, approved_by: null }); updated++; } else { await insert(t, 'assessments', { official_id: oid, period_id: period.id, revision: (last?.revision ?? 0) + 1, ...row, created_by: ctx?.user?.id ?? null }); created++; }
    }
    await audit(t, ctx, 'compute', 'assessments', null, null, { period: period.code, created, updated, unchanged });
    return { created, updated, unchanged };
  });
}
