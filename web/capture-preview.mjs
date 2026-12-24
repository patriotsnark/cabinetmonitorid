// Records public API answers from a running server so the single-page copy can work without one.
import fs from 'node:fs';
const base = process.argv[2] || 'http://localhost:8080', out = {};
const get = async (u) => { const r = await fetch(`${base}/api/v1${u}`); if (!r.ok) throw new Error(`${u} ${r.status}`); return (out[u] = await r.json()); };
for (const ds of ['official', 'sample']) {
  const m = await get(`/meta?dataset=${ds}`); await get(`/events?dataset=${ds}`);
  for (const i of await get(`/institutions?dataset=${ds}`)) await get(`/institutions/${i.code}/indicators`);
  for (const p of m.periods) {
    await get(`/overview?dataset=${ds}&period=${p.code}`); await get(`/institutions?dataset=${ds}&period=${p.code}`);
    const l = await get(`/officials?dataset=${ds}&period=${p.code}`), f = await get(`/officials?dataset=${ds}&period=${p.code}&status=former`);
    for (const o of [...l.items, ...f.items]) await get(`/officials/${o.slug}?period=${p.code}`);
  }
}
// Institution logos travel inside the page, in the small size the Android app also uses.
const logo = {};
for (const ds of ['official', 'sample']) for (const i of out[`/institutions?dataset=${ds}`]) if (i.emblem) logo[i.emblem.url] = `data:image/webp;base64,${fs.readFileSync(`../android/assets/emblems/${i.code}.webp`).toString('base64')}`;
// Identical objects are stored once, which keeps the page small.
const pool = [], idx = new Map(), pack = (v) => { if (typeof v === 'string' && logo[v]) { if (!idx.has(v)) { idx.set(v, pool.length); pool.push(logo[v]); } return { $: idx.get(v) }; } if (v === null || typeof v !== 'object') return v; const x = Array.isArray(v) ? v.map(pack) : Object.fromEntries(Object.entries(v).map(([k, y]) => [k, pack(y)])); const s = JSON.stringify(x); if (s.length < 60) return x; if (!idx.has(s)) { idx.set(s, pool.length); pool.push(x); } return { $: idx.get(s) }; };
const root = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, pack(v)]));
const js = `(()=>{const P=${JSON.stringify(pool)},R=${JSON.stringify(root)};const u=v=>v===null||typeof v!=='object'?v:Array.isArray(v)?v.map(u):typeof v.$==='number'?u(P[v.$]):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,u(x)]));window.__ICPM_SNAPSHOT__=new Proxy({},{get:(_,k)=>k in R?u(R[k]):undefined})})()`.replace(/</g, '\\u003c');
const f = 'dist-preview/index.html'; let html = fs.readFileSync(f, 'utf8');
html = html.replace('</title>', '</title>\n<meta name="claude:search" content="Bilingual cabinet performance monitor for Indonesia. Browse serving officials, open profiles, compare people, switch between 2024, 2025, and 2026, read the reshuffle timeline and the scoring methodology. White editorial dashboard with charts and tables. Also a scorecard, tracker or accountability dashboard.">');
html = html.replace('<head>', () => `<head><script>${js}</script>`);
fs.writeFileSync(f, html); console.log(`${Object.keys(out).length} answers, ${(html.length / 1e6).toFixed(2)} MB`);
