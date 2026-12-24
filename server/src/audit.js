import { createHash } from 'node:crypto';
import { q } from './db.js';

const canon = (v) => {
  if (v === null || v === undefined) return 'null';
  if (v instanceof Date) return JSON.stringify(v.toISOString());
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  if (typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
};
const plain = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v, (k, x) => (['data', 'password_hash', 'pages'].includes(k) ? undefined : x))));
const digest = (prev, r) => createHash('sha256').update(prev + canon([r.at, r.user_id, r.user_email, r.action, r.entity, r.entity_id, r.before, r.after])).digest('hex');

/** Write inside the caller's transaction, so a change and its record succeed or fail together. */
export async function audit(t, ctx, action, entity, entityId, before, after) {
  await t.q('SELECT pg_advisory_xact_lock(424242)');
  const prev = (await t.one('SELECT hash FROM audit_log ORDER BY id DESC LIMIT 1'))?.hash ?? 'genesis';
  const r = {
    at: new Date().toISOString(), user_id: ctx?.user?.id ?? null, user_email: ctx?.user?.email ?? 'system',
    action, entity, entity_id: entityId === null || entityId === undefined ? null : String(entityId),
    before: plain(before), after: plain(after),
  };
  await t.q(
    'INSERT INTO audit_log (at,user_id,user_email,action,entity,entity_id,before,after,ip,prev_hash,hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [r.at, r.user_id, r.user_email, action, entity, r.entity_id, r.before === null ? null : JSON.stringify(r.before), r.after === null ? null : JSON.stringify(r.after), ctx?.ip ?? null, prev, digest(prev, r)],
  );
}

export async function verifyChain() {
  const rows = await q('SELECT * FROM audit_log ORDER BY id');
  let prev = 'genesis';
  for (const r of rows) {
    const expect = digest(prev, { ...r, at: r.at.toISOString() });
    if (r.prev_hash !== prev || r.hash !== expect) return { ok: false, checked: rows.length, broken_at: r.id };
    prev = r.hash;
  }
  return { ok: true, checked: rows.length, broken_at: null };
}
