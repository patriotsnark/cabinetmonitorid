// Finds and downloads images from Wikimedia Commons when an administrator asks for it.
// Nothing is fetched on its own: each picture is shown with its license and has to be ticked by a person.
import { config } from './config.js';
import { ApiError, bad } from './db.js';
import { pageTitle } from '../data/wikipedia.js';

const HOSTS = new Set(['upload.wikimedia.org', 'commons.wikimedia.org', 'id.wikipedia.org']);
const headers = { 'user-agent': 'ICPM/1.2 (Indonesia Cabinet Performance Monitor; self-hosted)' };
const FREE = /^(public domain|pd\b|cc0|cc[ -]by([ -]sa)?\b|cc-zero|gfdl|copyrighted free use|attribution)/i;
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function get(url) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) }).catch(() => { throw new ApiError(502, 'wikimedia_unreachable'); });
  if (!r.ok) throw new ApiError(502, 'wikimedia_unreachable');
  return r;
}
const api = async (p) => (await get(`${config.wikimediaApi}?${new URLSearchParams({ format: 'json', formatversion: '2', ...p })}`)).json();

export async function fileInfo(files) {
  const out = new Map();
  for (let i = 0; i < files.length; i += 40) {
    const r = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiextmetadatafilter: 'LicenseShortName|Artist|Credit', titles: files.slice(i, i + 40).map((f) => `File:${f}`).join('|') });
    const from = new Map((r.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const p of r.query?.pages ?? []) {
      const x = p.imageinfo?.[0];
      if (!x) continue;
      const license = strip(x.extmetadata?.LicenseShortName?.value);
      const key = (from.get(p.title) ?? p.title).replace(/^[^:]+:/, '').replace(/ /g, '_');
      // Only files hosted on Commons under a free license. Local, non-free files are left out.
      out.set(key, { file: key, url: x.url, page_url: x.descriptionurl, width: x.width, height: x.height, mime: x.mime, license, artist: strip(x.extmetadata?.Artist?.value).slice(0, 160), free: p.imagerepository === 'shared' && FREE.test(license) });
    }
  }
  return out;
}

/** The lead image of the article about each name. */
export async function search(names, kind) {
  const titles = new Map();
  for (const n of names) titles.set(kind === 'photo' ? pageTitle(n) : /^Kementerian/.test(n) ? `${n.replace(/\/.*$/, '')} Republik Indonesia` : n, n);
  const found = [], all = [...titles.keys()];
  for (let i = 0; i < all.length; i += 40) {
    const r = await api({ action: 'query', prop: 'pageimages', piprop: 'name', pilicense: 'any', pilimit: '50', redirects: '1', titles: all.slice(i, i + 40).join('|') });
    const back = new Map(); for (const x of [...(r.query?.normalized ?? []), ...(r.query?.redirects ?? [])]) back.set(x.to, back.get(x.from) ?? x.from);
    for (const p of r.query?.pages ?? []) if (p.pageimage) { const t = titles.has(p.title) ? p.title : back.get(p.title); if (titles.has(t)) found.push({ name: titles.get(t), article: p.title, file: p.pageimage.replace(/ /g, '_') }); }
  }
  const info = await fileInfo([...new Set(found.map((f) => f.file))]);
  return found.map((f) => ({ ...f, ...info.get(f.file) })).filter((f) => f.url);
}

export async function download(file) {
  const name = String(file ?? '').replace(/^(File|Berkas):/i, '').trim().replace(/ /g, '_').slice(0, 300);
  if (!name) throw bad('required', { field: 'file' });
  const x = (await fileInfo([name])).get(name);
  if (!x) throw new ApiError(404, 'not_found');
  if (!x.free) throw bad('license_not_free', { license: x.license || '-' });
  const u = new URL(x.url);
  if (!config.wikimediaTest && (u.protocol !== 'https:' || !HOSTS.has(u.hostname))) throw bad('bad_url');
  const buf = Buffer.from(await (await get(u)).arrayBuffer());
  if (buf.length > config.maxUploadBytes) throw new ApiError(413, 'file_too_large');
  return { ...x, buf, credit: [x.artist, x.license, 'Wikimedia Commons'].filter(Boolean).join(', ') };
}
