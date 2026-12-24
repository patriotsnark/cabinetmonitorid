import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, Badge, CLASS_ORDER } from './core.jsx';

const ZONES = ['poor', 'below', 'satisfactory', 'strong', 'outstanding'];
const LO = { poor: 50, below: 60, satisfactory: 70, strong: 80, outstanding: 90 };
const initials = (s) => s.replace(/^(Kementerian|Ministry of|Lembaga|Badan)\s+/i, '').split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join('');

/** Every institution as its own logo, standing on its score. Narrow screens get one shelf for each class instead. */
export function Sky({ rows }) {
  const { t, f, n, p, cls } = useApp();
  const nav = useNavigate(), box = useRef(null);
  const [w, setW] = useState(0), [tip, setTip] = useState(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(box.current); return () => o.disconnect(); }, []);
  const by = Object.groupBy(rows, (r) => r.a?.classification ?? 'insufficient'), people = (xs) => new Set(xs.flatMap((r) => r.os.map((o) => o.slug))).size;
  const wide = w >= 860, zone = w / 5, cols = Math.max(4, Math.floor((zone - 10) / 40)), cell = (zone - 10) / cols, tile = Math.min(cell - 4, 40);
  const spots = [], tall = {};
  if (wide) for (const [zi, z] of ZONES.entries()) for (const r of [...(by[z] ?? [])].sort((a, b) => b.a.overall - a.a.overall)) {
    const c = Math.min(cols - 1, Math.max(0, Math.floor(((r.a.overall - LO[z]) / 10) * cols))), key = `${zi}.${c}`, k = tall[key] ?? 0;
    tall[key] = k + 1; spots.push({ r, x: zi * zone + 5 + c * cell + (cell - tile) / 2, k });
  }
  const step = tile + 4, H = Math.max(3, ...Object.values(tall)) * step + 12;
  const show = (r, e) => { const a = e.currentTarget.getBoundingClientRect(), b = box.current.getBoundingClientRect(); setTip({ r, x: Math.min(Math.max(a.left - b.left + a.width / 2, 140), Math.max(140, b.width - 140)), y: a.top - b.top }); };
  const Tile = ({ r, style }) => { const o = r.os[0]; return <button className="tile" style={style} aria-label={`${f(r, 'name')}, ${r.a?.overall != null ? n(r.a.overall) : t('common.no_data')}, ${cls(r.a?.classification ?? 'insufficient')}`} onMouseEnter={(e) => show(r, e)} onMouseLeave={() => setTip(null)} onFocus={(e) => show(r, e)} onBlur={() => setTip(null)} onClick={() => o && nav(p(`/kabinet/${o.slug}`))}>{r.emblem ? <img src={r.emblem.url} alt="" loading="lazy" /> : <span>{initials(f(r, 'name'))}</span>}</button>; };
  const Head = ({ z }) => { const xs = by[z] ?? []; return <><b className="zn">{xs.length}</b><span className="zc">{t(`class_short.${z}`)}</span><span className="zp">{t('home.sky_people', { n: people(xs) })}</span></>; };
  return (
    <div className={wide ? "sky wide" : "sky"} ref={box}>
      {wide ? <>
        <div className="zones">{ZONES.map((z) => <div key={z} className={`zone z-${z}`}><div className="zh"><Head z={z} /></div></div>)}</div>
        <div className="field-sky" style={{ height: H }}>{spots.map(({ r, x, k }) => <Tile key={r.code} r={r} style={{ left: x, bottom: 6 + k * step, width: tile, height: tile }} />)}</div>
        <div className="axis">{ZONES.map((z, i) => <div key={z} className={`c-${z}`}>{i > 0 && <span>{LO[z]}</span>}</div>)}</div>
      </> : <div className="shelves">{[...ZONES].reverse().map((z) => <div key={z} className={`shelf z-${z}`}><div className={`sh c-${z}`}><Head z={z} /></div><div className="sb">{(by[z] ?? []).sort((a, b) => b.a.overall - a.a.overall).map((r) => <Tile key={r.code} r={r} />)}{!by[z]?.length && <span className="muted small">{t('home.sky_none')}</span>}</div></div>)}</div>}
      {by.insufficient?.length > 0 && <div className="shelf z-insufficient" style={{ marginTop: 14 }}><div className="sh c-insufficient"><Head z="insufficient" /></div><div className="sb">{by.insufficient.map((r) => <Tile key={r.code} r={r} />)}</div></div>}
      {tip && <div className="tip" style={{ left: tip.x, top: tip.y }}><b>{f(tip.r, 'name')}</b>{tip.r.a?.overall != null && <span className="tv">{n(tip.r.a.overall)}</span>}<Badge code={tip.r.a?.classification ?? 'insufficient'} /><span className="muted">{tip.r.os.slice(0, 4).map((o) => o.full_name).join(', ')}{tip.r.os.length > 4 ? `, +${tip.r.os.length - 4}` : ''}</span></div>}
    </div>
  );
}

/** One bar per year, split by class. The year on screen is set in bold. */
export function Trend({ years }) {
  const { t, n, period, setPeriod, cls } = useApp();
  return (
    <div className="trend">{years.map((y) => <button key={y.code} className={y.code === period ? 'ty on' : 'ty'} aria-pressed={y.code === period} onClick={() => setPeriod(y.code)}>
      <b>{y.code}</b>
      <span className="ts">{[...ZONES].reverse().filter((z) => y.by_classification[z]).map((z) => <i key={z} className={`c-${z}`} style={{ flexGrow: y.by_classification[z] }} title={`${cls(z)}: ${y.by_classification[z]}`}>{y.by_classification[z]}</i>)}</span>
      <span className="tm">{t('home.trend_median', { n: n(y.median, 1) })}</span>
    </button>)}</div>
  );
}
export function ClassLegend({ counts }) {
  const { cls } = useApp();
  return <ul className="legend">{CLASS_ORDER.map((c) => <li key={c}><i className={`sw c-${c}`} />{cls(c)}{counts && <b>{counts[c] ?? 0}</b>}</li>)}</ul>;
}

export function Bars({ rows, max = 100, threshold, format, tone = 'blue', labelWidth }) {
  return (
    <div className="bars" style={labelWidth ? { '--lw': labelWidth } : undefined}>
      {rows.map((r) => (
        <div className="brow" key={r.key} title={r.title}>
          <span className="blab">{r.label}</span>
          <span className="btrack">
            {r.under > 0 && <i className="got" style={{ width: `${Math.min(100, (r.under / max) * 100)}%` }} />}{r.value !== null && r.value !== undefined ? <i className={r.tone ?? tone} style={{ width: `${Math.max(0, Math.min(100, (r.value / max) * 100))}%` }} /> : <em>{r.empty}</em>}
            {threshold !== undefined && <u style={{ left: `${(threshold / max) * 100}%` }} />}
          </span>
          <b className="bval">{r.shown ?? (r.value === null || r.value === undefined ? '\u2013' : format(r.value))}</b>
        </div>
      ))}
    </div>
  );
}

/** Score over time with a crosshair. Classification bands sit behind as hairlines. */
export function ScoreLine({ points }) {
  const { f, n, t, cls } = useApp();
  const [at, setAt] = useState(null);
  const W = 640, H = 240, L = 34, R = 56, T = 14, B = 34;
  const ys = points.map((p) => p.overall).filter((v) => v !== null);
  const lo = Math.min(50, Math.floor((Math.min(...ys, 60) - 5) / 10) * 10);
  const x = (i) => L + (points.length === 1 ? (W - L - R) / 2 : 34 + (i * (W - L - R - 34)) / (points.length - 1));
  const y = (v) => T + ((100 - v) * (H - T - B)) / (100 - lo);
  const seg = []; let cur = [];
  points.forEach((p, i) => { if (p.overall === null) { if (cur.length) seg.push(cur); cur = []; } else cur.push([x(i), y(p.overall)]); });
  if (cur.length) seg.push(cur);
  const move = (e) => { const r = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; setAt(points.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0)); };
  const last = points.findLastIndex((p) => p.overall !== null);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={points.map((p) => `${f(p, 'name')}: ${p.overall === null ? cls('insufficient') : n(p.overall)}`).join('. ')} onMouseMove={move} onMouseLeave={() => setAt(null)}>
        {[50, 60, 70, 80, 90, 100].filter((v) => v >= lo).map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {points.map((p, i) => <text key={p.code} x={x(i)} y={H - 10} textAnchor="middle">{f(p, 'name')}</text>)}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} className="cross" />}
        {seg.map((s, i) => <polyline key={i} points={s.map((c) => c.join(',')).join(' ')} className="line" />)}
        {points.map((p, i) => p.overall !== null && <g key={p.code}><circle cx={x(i)} cy={y(p.overall)} r="7" className={`dot f-${p.classification}`} />{i !== last && <text x={x(i)} y={y(p.overall) - 14} textAnchor="middle" className="end">{n(p.overall)}</text>}</g>)}
        {last >= 0 && <text x={x(last) + 13} y={y(points[last].overall) + 5} className="end">{n(points[last].overall)}</text>}
      </svg>
      {at !== null && <figcaption className="tip static"><b>{f(points[at], 'name')}</b>{points[at].overall !== null && <span>{t('table.score')} {n(points[at].overall)}</span>}<Badge code={points[at].classification} /><span>{t('score.completeness')} {n(points[at].completeness, 1)}%</span></figcaption>}
    </figure>
  );
}

/** Arrivals by date. Height is the number of current members who started that day. */
export function Arrivals({ officials }) {
  const { d, t } = useApp();
  const [at, setAt] = useState(null);
  const by = new Map();
  officials.forEach((o) => { if (!o.start_date) return; const k = o.start_date < '2024-10-21' ? '2024-10-21' : o.start_date; by.set(k, [...(by.get(k) ?? []), o]); });
  const ds = [...by.keys()].sort();
  if (!ds.length) return null;
  const W = 640, H = 220, L = 30, R = 16, T = 22, B = 30, day = 864e5;
  const a = Date.parse('2024-10-01'), z = Math.max(Date.parse(ds.at(-1)) + 40 * day, Date.parse('2026-12-31'));
  const x = (s) => L + ((Date.parse(s) - a) / (z - a)) * (W - L - R);
  const max = Math.max(...[...by.values()].map((v) => v.length)), top = Math.ceil(max / 20) * 20;
  const y = (v) => H - B - (v / top) * (H - T - B);
  const ticks = ['2024-10-01', '2025-04-01', '2025-10-01', '2026-04-01', '2026-10-01'];
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ds.map((k) => `${d(k)}: ${by.get(k).length}`).join('. ')} onMouseLeave={() => setAt(null)}>
        {Array.from({ length: top / 20 + 1 }, (_, i) => i * 20).map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {ticks.map((k) => <text key={k} x={x(k)} y={H - 8} textAnchor="middle">{d(k, { month: 'short', year: 'numeric' })}</text>)}
        {ds.map((k) => <g key={k} onMouseEnter={() => setAt(k)}><rect x={x(k) - 9} y={T} width="18" height={H - T - B} fill="transparent" /><rect x={x(k) - 4} y={y(by.get(k).length)} width="8" height={H - B - y(by.get(k).length)} rx="2" className={at === k ? 'bar on' : 'bar'} />{by.get(k).length >= 10 && <text x={x(k)} y={y(by.get(k).length) - 6} textAnchor="middle" className="end">{by.get(k).length}</text>}</g>)}
      </svg>
      {at && <figcaption className="tip static"><b>{d(at)}</b><span>{t('home.arrivals_n', { n: by.get(at).length })}</span><span className="muted">{by.get(at).slice(0, 4).map((o) => o.full_name).join(', ')}{by.get(at).length > 4 ? `, +${by.get(at).length - 4}` : ''}</span></figcaption>}
    </figure>
  );
}
