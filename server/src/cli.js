import { migrate, pool } from './db.js';
import { seedIfEmpty, enrich, createUser } from './seed.js';
const [cmd, email, name, role = 'admin'] = process.argv.slice(2);
try {
  await migrate();
  if (cmd === 'seed') { const a = await seedIfEmpty(), b = await enrich(); console.log(a || b ? 'done' : 'already seeded'); }
  else if (cmd === 'create-admin') {
    if (!email || !name || !['admin', 'analyst', 'verifier'].includes(role)) throw new Error('usage: npm run create-admin -- email "Full Name" [admin|analyst|verifier]');
    const u = await createUser({ email, name, role, password: process.env.ICPM_PASSWORD });
    console.log(`created ${u.role} ${u.email}`);
    if (u.password) console.log(`one-time password: ${u.password}\nyou will be asked to change it at first sign in`);
  } else if (cmd === 'export') {
    if (!email) throw new Error('usage: npm run export -- folder [--no-reports]');
    await seedIfEmpty(); await enrich();
    const { exportSite } = await import('./export.js');
    await exportSite(email, { reports: name !== '--no-reports' });
  } else if (cmd !== 'migrate') throw new Error('commands: migrate, seed, create-admin, export');
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { await pool.end(); }
