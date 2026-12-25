// Builds id.json and en.json from source.txt, so both languages always share the same keys.
import fs from 'node:fs';
import { titleCase } from './titlecase.mjs';
// Headings, menus, buttons, labels and table heads take title case. Sentences and small fragments do not.
const PLAIN = /^(person\.|wiki\.(lead|confirm|progress|done|failed)|error|scope|lhkpn\.about|profile\.(since|pending_evidence|not_verified_yet|none_verified|by_|no_verified)|report\.(generated|independent)|common\.unknown|reason|notif|act|ent|imp\.rows|common\.(to|now|page|days|period_)|home\.(arrivals_n|people_n|evidence_n|threshold)|inst\.(count|search_ph)|dir\.(count|search_ph|vacant_since)|met\.(adapted|p\d|specific|under|rule\d)|profile\.(coverage_|look_in)|ai\.(doc_meta|engine_)|as\.(computed|rev)|role\.\w+_note|f\.\w+_note|preview|cmp\.(none|report|search|staff_asof)|app\.(server_note|live|offline|bundled))/;
const style = (k, v, l) => (PLAIN.test(k) || (/[.?]$/.test(v) && !/title/.test(k)) ? v : titleCase(v, l));
const dir = new URL('.', import.meta.url), id = {}, en = {};
for (const [n, l] of fs.readFileSync(new URL('source.txt', dir), 'utf8').split('\n').entries()) {
  if (!l.trim()) continue;
  const p = l.split('|');
  if (p.length !== 3 || p.some((x) => !x)) throw new Error(`line ${n + 1}: expected key|id|en`);
  if (id[p[0]]) throw new Error(`line ${n + 1}: duplicate ${p[0]}`);
  const v = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  if (v(p[1]) !== v(p[2])) throw new Error(`line ${n + 1}: placeholders differ`);
  id[p[0]] = style(p[0], p[1], 'id'); en[p[0]] = style(p[0], p[2], 'en');
}
fs.writeFileSync(new URL('id.json', dir), JSON.stringify(id, null, 1)); fs.writeFileSync(new URL('en.json', dir), JSON.stringify(en, null, 1));
console.log(`${Object.keys(id).length} keys in each language`);
