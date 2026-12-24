// Title case for headings and labels. Indonesian follows EYD: every word takes a capital
// except prepositions, conjunctions and particles that are not in first position.
const SMALL = {
  id: new Set('di ke dari dan yang untuk pada dalam dengan atau oleh bagi sebagai terhadap per serta agar tetapi karena bila hingga sampai sejak tentang antara atas jika maka namun lalu para si sang demi guna tanpa seperti kepada'.split(' ')),
  en: new Set('a an and as at but by for from in into nor of off on onto or over per so than the to up via with'.split(' ')),
};
const up = (w) => w.replace(/^([("'\u2018\u201c]*)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
export function titleCase(s, lang) {
  if (!s) return s;
  let first = true, prev = '';
  return s.split(/(\s+)/).map((tok) => {
    if (/^\s*$/.test(tok) || /^\{\w+\}$/.test(tok)) { if (tok.trim()) first = false; return tok; }
    const bare = tok.toLowerCase().replace(/[^\p{L}]/gu, '');
    // "atas" is a preposition in "opini atas laporan" but a noun in "di atas".
    const noun = bare === 'atas' && ['di', 'ke', 'dari'].includes(prev);
    const small = !first && !noun && SMALL[lang].has(bare) && tok === tok.toLowerCase();
    first = false; prev = bare;
    if (small) return tok;
    // Both halves of a reduplicated or hyphenated word take a capital: Rata-Rata, Hak-Hak.
    return tok.split('-').map((p, i) => (i && SMALL[lang].has(p) ? p : up(p))).join('-').replace(/\/(\p{Ll})/gu, (_, c) => `/${c.toUpperCase()}`);
  }).join('');
}
