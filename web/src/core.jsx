import markDark from '@brand/icpm-mark-dark.svg';
import markLight from '@brand/icpm-mark-light.svg';
import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { Link as RLink, useLocation } from 'react-router-dom';
import idDict from '@i18n/id.json';
import enDict from '@i18n/en.json';

// 69.99 is Below Expectations, so one decimal must read 69.9 and not 70.0.
export const keepClass = (v) => { const up = [60, 70, 80, 90].find((b) => v < b && v >= b - 0.05); return up ? up - 0.1 : v; };

const DICT = { id: idDict, en: enDict };
const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

export async function api(url, opts = {}) {
  if (__PREVIEW__) {
    const hit = window.__ICPM_SNAPSHOT__?.[url];
    if (hit === undefined) throw Object.assign(new Error('preview_only'), { code: 'preview_only' });
    return hit;
  }
  if (__STATIC__) {
    // GitHub Pages and other plain hosts: every answer was written to a file when the site was built.
    let r; try { r = await fetch(`data${url.replace(/[?&]/g, '~').replaceAll('=', '-')}.json`); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
    if (!r.ok) throw Object.assign(new Error('not_found'), { code: r.status === 404 ? 'not_found' : 'server_error' });
    return r.json();
  }
  let res;
  try { res = await fetch(`/api/v1${url}`, { credentials: 'same-origin', ...opts }); } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
  const type = res.headers.get('content-type') || '';
  const body = type.includes('json') ? await res.json() : null;
  if (!res.ok) throw Object.assign(new Error(body?.error || 'server_error'), { code: body?.error || 'server_error', params: body?.params, status: res.status });
  return body;
}
const cache = new Map();
export function useApi(url, deps = []) {
  const [s, set] = useState({ data: cache.get(url) ?? null, error: null, loading: !cache.has(url) });
  useEffect(() => {
    if (!url) { set({ data: null, error: null, loading: false }); return undefined; }
    let live = true;
    set({ data: cache.get(url) ?? null, error: null, loading: !cache.has(url) });
    api(url).then((d) => { cache.set(url, d); if (live) set({ data: d, error: null, loading: false }); }, (e) => live && set({ data: null, error: e, loading: false }));
    return () => { live = false; };
  }, [url, ...deps]);
  return s;
}

export function AppProvider({ children }) {
  const [lang, setLangState] = useState(() => (store.get('icpm.lang') === 'en' ? 'en' : 'id'));
  const [periods, setPeriods] = useState({});
  const loc = useLocation();
  // The fictional demonstration exists only on a server install, never on the public static site.
  const sample = !__STATIC__ && (loc.pathname === '/contoh' || loc.pathname.startsWith('/contoh/'));
  const dataset = sample ? 'sample' : 'official';
  const { data: meta, error } = useApi(`/meta?dataset=${dataset}`);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l) => { setLangState(l); store.set('icpm.lang', l); }, []);
  const value = useMemo(() => {
    const loc_ = lang === 'id' ? 'id-ID' : 'en-GB';
    const t = (k, p) => { let s = DICT[lang][k] ?? k; if (p) for (const [a, b] of Object.entries(p)) s = s.replaceAll(`{${a}}`, b); return s; };
    const m = meta?.dataset === dataset ? meta : null;
    return {
      lang, setLang, t, sample, dataset, meta: m, metaError: error,
      period: periods[dataset] ?? m?.current_period, setPeriod: (c) => setPeriods((x) => ({ ...x, [dataset]: c })),
      p: (path) => (sample ? `/contoh${path === '/' ? '' : path}` : path),
      f: (o, key) => o?.[`${key}_${lang}`] ?? '',
      n: (v, d = 2) => (v === null || v === undefined ? '\u2013' : (d === 1 ? keepClass(Number(v)) : Number(v)).toLocaleString(loc_, { minimumFractionDigits: d, maximumFractionDigits: d })),
      num: (v) => (v === null || v === undefined ? '\u2013' : Number(v).toLocaleString(loc_, { maximumFractionDigits: 2 })),
      d: (v, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (v ? new Date(v).toLocaleDateString(loc_, { timeZone: 'Asia/Jakarta', ...o }) : t('common.unknown')),
      dt: (v) => (v ? new Date(v).toLocaleString(loc_, { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '\u2013'),
      cls: (c) => [...(m?.bands ?? []), m?.insufficient].find((b) => b?.code === c)?.[lang] ?? t(`class_short.${c}`),
      err: (e) => { const k = `error.${e?.code}`; return DICT[lang][k] ? t(k, e.params) : t('error.server_error'); },
    };
  }, [lang, setLang, meta, error, sample, dataset, periods]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const Link = ({ to, ...r }) => { const { p } = useApp(); return <RLink to={p(to)} {...r} />; };

export const CLASS_ORDER = ['outstanding', 'strong', 'satisfactory', 'below', 'poor', 'insufficient'];
export function Badge({ code, short }) {
  const { cls, t } = useApp();
  return <span className="badge"><i className={`sw c-${code}`} aria-hidden="true" />{short ? t(`class_short.${code}`) : cls(code)}</span>;
}
export function Photo({ o, size = 'card' }) {
  const { t, sample } = useApp();
  const none = sample ? t('photo.fictional') : '';
  if (o.photo) return <img className={`photo ${size}`} src={o.photo.url} alt={t('photo.alt', { name: o.full_name })} loading="lazy" width="400" height="500" />;
  const em = o.emblem ?? o.appointments?.find((a) => !a.end_date)?.emblem;
  return (
    <span className={`photo ${size} none${em ? ' has' : ''} k-${o.category ?? o.appointments?.find((a) => !a.end_date)?.category ?? 'minister'}`} role="img" aria-label={none ? `${o.full_name}. ${none}` : o.full_name}>
      {em ? <img className="pe" src={em.url} alt="" loading="lazy" /> : <svg viewBox="0 0 80 100" aria-hidden="true"><circle cx="40" cy="38" r="15" /><path d="M12 100c0-22 12-36 28-36s28 14 28 36z" /></svg>}
      {none && size !== 'mini' && <small>{none}</small>}
    </span>
  );
}
export function Status({ loading, error, empty }) {
  const { t, err } = useApp();
  if (error) return <p className="status" role="alert">{err(error)}</p>;
  if (loading) return <p className="status" role="status">{t('common.loading')}</p>;
  if (empty) return <p className="status">{empty}</p>;
  return null;
}
export function Source({ s, page }) {
  const { t } = useApp();
  if (!s) return <span className="muted">{t('common.no_source')}</span>;
  const label = <>{s.title}{s.publisher ? `, ${s.publisher}` : ''}{page ? `, ${t('common.page')} ${page}` : ''}</>;
  return s.url ? <a className="src" href={s.url} target="_blank" rel="noopener noreferrer">{label}</a> : <span className="src">{label}</span>;
}
/** Years as buttons, since there are only a few. Longer or named lists fall back to a menu. */
export function PeriodSelect() {
  const { meta, period, setPeriod, f, t } = useApp();
  if (!meta) return null;
  const ps = [...meta.periods].reverse();
  if (ps.length <= 5 && ps.every((p) => /^\d{4}$/.test(p.code))) return <div className="years" role="group" aria-label={t('common.period')}>{ps.map((p) => <button key={p.code} aria-pressed={p.code === period} onClick={() => setPeriod(p.code)}>{p.code}</button>)}</div>;
  return <label className="field inline"><span>{t('common.period')}</span><select value={period} onChange={(e) => setPeriod(e.target.value)}>{meta.periods.map((p) => <option key={p.code} value={p.code}>{f(p, 'name')}</option>)}</select></label>;
}
export function PeriodNote() {
  const { meta, period, f } = useApp();
  const x = f(meta?.periods.find((p) => p.code === period), 'note');
  return x ? <p className="muted small pnote">{x}</p> : null;
}
export function usePageTitle(title) { useEffect(() => { document.title = title ? `${title} | ICPM` : 'Indonesia Cabinet Performance Monitor'; }, [title]); }
/** The ICPM mark, unless an administrator has installed another site logo. */
export function Logo({ light }) {
  const { meta, t } = useApp();
  return meta?.logo ? <img className="own" src={meta.logo} alt={t('brand.logo_alt')} /> : <img className="mark" src={light ? markLight : markDark} alt={t('brand.logo_alt')} width="104" height="64" />;
}
/** Logo of a ministry or agency, always whole and on white. */
export function Emblem({ e, name, size = 28, wide = 2.4 }) {
  return e ? <span className="emb" style={{ height: size, maxWidth: size * wide }}><img src={e.url} alt={name ? `Logo ${name}` : ''} title={e.credit || undefined} loading="lazy" style={{ maxHeight: size - 6 }} /></span> : null;
}
export function LangSwitch() {
  const { lang, setLang, t } = useApp();
  return <div className="lang" role="group" aria-label={t('lang.label')}><button aria-pressed={lang === 'id'} onClick={() => setLang('id')} lang="id" title="Bahasa Indonesia">ID</button><button aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en" title="English">EN</button></div>;
}
