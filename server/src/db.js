import pg from 'pg';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';

pg.types.setTypeParser(1082, (v) => v); // dates stay YYYY-MM-DD
pg.types.setTypeParser(1700, Number);
pg.types.setTypeParser(20, Number);

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
export const q = async (text, params) => (await pool.query(text, params)).rows;
export const one = async (text, params) => (await pool.query(text, params)).rows[0] ?? null;

export async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const out = await fn({
      q: async (t, p) => (await c.query(t, p)).rows,
      one: async (t, p) => (await c.query(t, p)).rows[0] ?? null,
    });
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}

export async function migrate(log = console.log) {
  await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const dir = path.join(config.root, 'db');
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const done = new Set((await q('SELECT name FROM schema_migrations')).map((r) => r.name));
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = await fs.readFile(path.join(dir, f), 'utf8');
    await tx(async (t) => { await t.q(sql); await t.q('INSERT INTO schema_migrations (name) VALUES ($1)', [f]); });
    log(`migrated ${f}`);
  }
}

export class ApiError extends Error {
  constructor(status, code, params) { super(code); this.status = status; this.code = code; this.params = params; }
}
export const bad = (code, params) => new ApiError(400, code, params);
export const notFound = () => new ApiError(404, 'not_found');
