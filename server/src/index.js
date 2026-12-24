import { config } from './config.js';
import { migrate, one, pool } from './db.js';
import { buildApp } from './app.js';
import { seedIfEmpty, enrich, createUser } from './seed.js';

await migrate();
await seedIfEmpty();
await enrich();
// Hosts without a terminal can name the first administrator in two variables. They are ignored once any account exists.
const { ICPM_ADMIN_EMAIL: email, ICPM_ADMIN_PASSWORD: password } = process.env;
if (email && password && !(await one('SELECT 1 FROM users'))) {
  if (password.length < 12) throw new Error('ICPM_ADMIN_PASSWORD needs at least 12 characters');
  await createUser({ email, name: 'Administrator', role: 'admin', password, mustChange: true });
}
const app = await buildApp();
await app.listen({ port: config.port, host: config.host });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await app.close(); await pool.end(); process.exit(0); });
