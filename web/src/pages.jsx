import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp, useApi, Link, Badge, Emblem, Photo, Status, Source, PeriodSelect, PeriodNote, usePageTitle, CLASS_ORDER } from './core.jsx';
import { Sky, Trend, Bars, ScoreLine, Arrivals } from './charts.jsx';

const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
const SECTORS = ['polkam', 'hukum', 'ekonomi', 'hilirisasi', 'pmk', 'infra', 'pm', 'pangan', 'lainnya'];
const bare = (x) => x.replace(/\.$/, '');
/** Institutions with their serving officials and score. Sample data has no institution scores, so the first official's is used. */
const joined = (insts, items) => insts.map((i) => ({ ...i, os: items.filter((o) => o.institution === i.code || o.concurrent.some((c) => c.institution === i.code)), a: i.assessment ?? items.find((o) => (o.assessment.institution ?? o.institution) === i.code)?.assessment })).filter((i) => i.os.length);
const CATS = ['coordinating', 'minister', 'deputy', 'cabinet_level'];

export function Person({ o }) {
  const { f, t, n } = useApp();
  return <Link className="person" to={`/kabinet/${o.slug}`}><Photo o={o} /><h3>{o.full_name}</h3><p>{f(o, 'title')}</p>{o.photo && <Emblem e={o.emblem} name={f(o, 'inst')} size={34} />}<Badge code={o.assessment.classification} short />{o.assessment.provisional && <span className="small muted" style={{ display: 'block', marginTop: 4 }}>{t('person.proxy', { n: n(o.assessment.overall) })}</span>}</Link>;
}

export function Home() {
  const { t, f, n, d, dataset, period, meta, sample } = useApp();
  usePageTitle(t('nav.overview'));
  const o = useApi(period && `/overview?${qs({ dataset, period })}`);
  const list = useApi(period && `/officials?${qs({ dataset, period })}`);
  const inst = useApi(period && `/institutions?${qs({ dataset, period })}`);
  const ev = useApi(`/events?dataset=${dataset}`);
  const rows = useMemo(() => (inst.data && list.data ? joined(inst.data, list.data.items) : []), [inst.data, list.data]);
  if (!o.data || !meta) return <div className="wrap"><Status loading={!o.error} error={o.error} /></div>;
  const v = o.data, proxy = v.scheme === 'proxy' && v.scored > 0, first = v.officials.filter((x) => x.start_date && x.start_date <= '2024-10-21').length;
  const ranked = rows.filter((r) => r.a?.overall != null).sort((a, b) => b.a.overall - a.a.overall), med = v.trend.find((y) => y.code === period)?.median;
  const Rank = ({ title, xs }) => <div><h2>{title}</h2><ol className="rank">{xs.map((r) => <li key={r.code}><Emblem e={r.emblem} name={f(r, 'name')} size={46} wide={1.3} /><Link to={`/kabinet/${r.os[0].slug}`}>{f(r, 'name')}</Link><b>{n(r.a.overall, 1)}</b><i className={`sw c-${r.a.classification}`} title={t(`class_short.${r.a.classification}`)} /></li>)}</ol></div>;
  return (
    <div className="wrap">
      <div className="lede bleed t-blue">
        <div>
          <h1>{sample ? t('home.title_sample') : proxy ? t('home.title_proxy') : v.scored ? t('home.title_scored', { scored: v.scored, total: v.total }) : t('home.title_none', { total: v.total })}</h1>
          <p>{sample ? t('home.lead_sample') : proxy ? t('home.lead_proxy', { total: v.total }) : v.scored ? t('home.lead_scored') : t('home.lead_none')}</p>
        </div>
        <div>
          <PeriodSelect />
          <dl className="facts" style={{ marginTop: 12 }}>
            <div><dt>{t('home.active')}</dt><dd>{v.total}</dd></div>
            {ranked.length > 0 && <div><dt>{t('home.institutions')}</dt><dd>{ranked.length}</dd></div>}
            {med != null && <div><dt>{t('home.median')}</dt><dd>{n(med, 1)}</dd></div>}
            {ranked.length > 0 && <div><dt>{t('home.range')}</dt><dd>{n(ranked.at(-1).a.overall, 1)} {t('common.to')} {n(ranked[0].a.overall, 1)}</dd></div>}
          </dl>
        </div>
      </div>
      <section className="blk"><header className="row spread"><div><h2>{t('home.waffle')}</h2><p>{t('home.waffle_note')}</p></div><Link to="/institusi">{t('home.sky_list')}</Link></header><Sky rows={rows} /><PeriodNote /></section>
      {ranked.length >= 10 && <section className="blk two"><Rank title={t('home.high')} xs={ranked.slice(0, 5)} /><Rank title={t('home.low')} xs={ranked.slice(-5).reverse()} /></section>}
      {list.data && <section className="blk bleed t-yellow"><header className="row spread"><h2>{sample ? t('home.members') : t('home.coordinating')}</h2><Link to="/kabinet">{t('home.all_members', { n: v.total })}</Link></header><div className="people lead8">{(sample ? list.data.items : list.data.items.filter((x) => x.category === 'coordinating')).map((x) => <Person key={x.slug} o={x} />)}</div></section>}
      <section className="blk two">
        {v.trend.length > 1 ? <div><h2>{t('home.trend')}</h2><p className="muted">{t('home.trend_note')}</p><Trend years={v.trend} /></div> : <div><h2>{t('home.coverage')}</h2><p className="muted">{t('home.coverage_note')}</p>
          <Bars rows={v.criteria.map((c) => ({ key: c.code, label: f(c, 'name'), value: c.coverage, under: c.collected, shown: `${n(Math.max(c.coverage, c.collected), 0)}%` }))} threshold={meta.rules.minCriterionCoverage} format={(x) => `${n(x, 0)}%`} /><p className="thr">{t('home.threshold', { n: meta.rules.minCriterionCoverage })}</p></div>}
        {v.scored > 0 && <div><h2>{t('home.medians')}</h2><p className="muted">{t(proxy ? 'home.medians_proxy' : 'home.medians_note')}</p><Bars rows={v.criteria.map((c) => ({ key: c.code, label: f(c, 'name'), value: c.median, tone: tone(c.median, meta.bands) }))} format={(x) => n(x, 1)} /></div>}
      </section>
      <section className="blk two">
        <div><h2>{t('home.arrivals')}</h2><p className="muted">{t('home.arrivals_note', { first, total: v.total })}</p><Arrivals officials={v.officials} /></div>
        <div>{!sample && <><h2>{t('home.latest')}</h2>{(ev.data ?? []).slice(0, 4).map((e) => <p key={e.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0', margin: 0 }}><b>{d(e.event_date)}</b> {f(e, 'title')}</p>)}<p style={{ marginTop: 14 }}><Link to="/perombakan">{t('home.all_changes')}</Link></p></>}</div>
      </section>
      {!sample && v.vacancies.length > 0 && <section className="blk bleed t-red"><h2>{t('home.vacant')}</h2>{v.vacancies.map((x) => <div key={x.title_id} style={{ marginTop: 14 }}><h3>{f(x, 'title')}</h3><p style={{ margin: '6px 0' }}>{f(x, 'note')}</p><p className="small"><Source s={x.source} /></p></div>)}</section>}
    </div>
  );
}

export function Directory() {
  const { t, f, n, d, dataset, period, meta, cls } = useApp();
  usePageTitle(t('nav.cabinet'));
  const [sp, setSp] = useSearchParams();
  const g = (k) => sp.get(k) ?? '';
  const set = (k, v) => { const x = new URLSearchParams(sp); if (v) x.set(k, v); else x.delete(k); setSp(x, { replace: true }); };
  const { data, error } = useApi(period && `/officials?${qs({ dataset, period })}`);
  const ov = useApi(period && `/overview?${qs({ dataset, period })}`);
  const rows = useMemo(() => {
    if (!data) return [];
    const terms = g('q').toLowerCase().split(/\s+/).filter(Boolean);
    const out = data.items.filter((r) => {
      const hay = [r, ...r.concurrent].flatMap((x) => [x.title_id, x.title_en, x.inst_id, x.inst_en]).concat(r.full_name).join(' ').toLowerCase();
      return terms.every((w) => hay.includes(w)) && (!g('cat') || r.category === g('cat')) && (!g('sector') || r.sector === g('sector') || r.concurrent.some((c) => c.sector === g('sector'))) && (!g('class') || r.assessment.classification === g('class'));
    });
    const by = { name: (a, b) => a.full_name.localeCompare(b.full_name, 'id'), score: (a, b) => (b.assessment.overall ?? -1) - (a.assessment.overall ?? -1) || b.assessment.completeness - a.assessment.completeness, tenure: (a, b) => (a.start_date ?? '9').localeCompare(b.start_date ?? '9') }[g('sort')];
    return by ? [...out].sort(by) : out;
  }, [data, sp]);
  const table = g('view') === 'table';
  const vac = !g('q') && !g('class') && !g('sort') ? (ov.data?.vacancies ?? []).filter((v) => (!g('cat') || g('cat') === v.category) && (!g('sector') || g('sector') === v.sector)) : [];
  const sel = (k, label, opts) => <label className="field"><span>{label}</span><select value={g(k)} onChange={(e) => set(k, e.target.value)}><option value="">{t('common.all')}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  return (
    <div className="wrap">
      <div className="head bleed t-blue"><div><h1>{t('dir.title')}</h1><p>{t('dir.lead')}</p></div><PeriodSelect /></div>
      <div className="filters">
        <label className="field grow"><span>{t('common.search')}</span><input type="search" value={g('q')} onChange={(e) => set('q', e.target.value)} placeholder={t('dir.search_ph')} /></label>
        {sel('cat', t('dir.category'), CATS.map((c) => [c, t(`category_plural.${c}`)]))}
        {sel('sector', t('dir.sector'), SECTORS.map((c) => [c, t(`sector.${c}`)]))}
        {sel('class', t('dir.class'), CLASS_ORDER.map((c) => [c, cls(c)]))}
        <label className="field"><span>{t('dir.sort')}</span><select value={g('sort')} onChange={(e) => set('sort', e.target.value)}>{['', 'name', 'score', 'tenure'].map((s) => <option key={s} value={s}>{t(`sort.${s || 'protocol'}`)}</option>)}</select></label>
        <div className="seg" role="group" aria-label={t('dir.view')}><button aria-pressed={!table} onClick={() => set('view', '')}>{t('dir.photos')}</button><button aria-pressed={table} onClick={() => set('view', 'table')}>{t('dir.table')}</button></div>
      </div>
      {data && <p className="muted small" role="status">{t('dir.count', { n: rows.length, total: data.total })}</p>}
      {rows.some((o) => o.assessment.provisional) && <p className="muted small" style={{ marginBottom: 20 }}>{t("dir.proxy_note")}</p>}
      <Status loading={!data} error={error} />
      {data && !rows.length && <Status empty={t('dir.empty')} />}
      {!table ? <div className="people">{rows.map((o) => <Person key={o.slug} o={o} />)}{vac.map((x) => <div className="person" key={x.title_id}><div className="vac">{t('dir.vacant')}</div><h3>{f(x, 'title')}</h3><p>{t('dir.vacant_since', { d: d(x.since) })}</p></div>)}</div>
        : <div className="scroll"><table className="stackt"><thead><tr><th>{t('table.name')}</th><th>{t('table.position')}</th><th>{t('table.start')}</th><th>{t('table.class')}</th><th className="r">{t('table.score')}</th><th className="r">{t('table.data')}</th></tr></thead><tbody>{rows.map((o) => <tr key={o.slug}><td><Link to={`/kabinet/${o.slug}`}>{o.full_name}</Link></td><td data-l={t('table.position')}>{f(o, 'title')}</td><td data-l={t('table.start')} style={{ whiteSpace: 'nowrap' }}>{d(o.start_date)}</td><td data-l={t('table.class')}><Badge code={o.assessment.classification} short /></td><td data-l={t('table.score')} className="r">{n(o.assessment.overall)}</td><td data-l={t('table.data')} className="r">{n(o.assessment.completeness, 1)}%</td></tr>)}</tbody></table></div>}
    </div>
  );
}

const tone = (v, bands) => (v === null || v === undefined ? 'blue' : bands.find((b) => v >= b.min)?.code ?? 'blue');
const rupiah = (v, lang) => (v === null || v === undefined ? '\u2013' : `Rp\u00a0${Number(v).toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB')}`);
const reportUrl = (path, q) => (__STATIC__ ? `reports/${q.period}/${q.lang}/${path}` : `/api/v1/reports/${path}?${qs(q)}`);
export const actualText = (i, v, lang, num) => (i.method === 'scale' ? i.params.levels.find((l) => l.value === v)?.[lang] ?? num(v) : num(v));

function Criterion({ c }) {
  const { t, f, n, num, lang, meta } = useApp();
  return (
    <details className="crit">
      <summary><b>{f(c, 'name')}</b><span className="w muted num small">{c.weight}%</span>
        <span className="btrack" title={`${t('table.coverage')} ${n(c.coverage, 0)}%`}>{c.score !== null ? <i className={tone(c.score, meta.bands)} style={{ width: `${c.score}%` }} /> : <em>{t('profile.coverage_n', { v: c.verified, t: c.total })}</em>}</span>
        <span className={c.score === null ? 'val na' : 'val'}>{c.score === null ? t('common.no_data') : n(c.score, 1)}</span></summary>
      <div className="inner"><p className="small muted">{bare(f(meta.criteria.find((x) => x.code === c.code), 'desc'))}. {t('profile.coverage_line', { c: n(c.coverage, 0), min: meta.rules.minCriterionCoverage })}</p>
        <table className="stackt"><thead><tr><th>{t('table.indicator')}</th><th className="r">{t('table.weight')}</th><th className="r">{t('table.target')}</th><th className="r">{t('table.actual')}</th><th className="r">{t('table.score')}</th><th>{t('table.source')}</th></tr></thead>
          <tbody>{c.indicators.map((i) => <tr key={i.code}><td>{f(i, 'name')}<div className="muted small">{f(i, 'unit')}</div></td><td data-l={t('table.weight')} className="r">{num(i.weight)}%</td><td data-l={t('table.target')} className="r">{num((i.evidence ?? i.pending)?.target)}</td><td data-l={t('table.actual')} className="r">{i.evidence || i.pending ? actualText(i, (i.evidence ?? i.pending).actual, lang, num) : '\u2013'}</td><td data-l={t('table.score')} className="r">{i.score === null ? '\u2013' : n(i.score, 1)}</td><td data-l={t('table.source')} style={{ minWidth: 190 }}>{i.evidence ? <><Source s={i.evidence.source} page={i.evidence.page} />{i.evidence.quote && <p className="quote">{t('profile.quote')}: {i.evidence.quote}</p>}{i.evidence.basis !== 'own' && i.evidence.basis_id && <p className="quote">{i.evidence[`basis_${lang}`]}</p>}{f(i.evidence, 'note') && <p className="quote">{f(i.evidence, 'note')}</p>}{i.evidence.data_year && <span className="yr">{t('profile.year_of', { y: i.evidence.data_year })}</span>}</> : i.pending ? <><Source s={i.pending.source} page={i.pending.page} /><br /><span className="tag" style={{ marginLeft: 0 }}>{t('profile.pending_evidence')}</span></> : <span className="muted small">{t('profile.no_verified')}{i.source_hint ? ` ${t('profile.look_in', { s: i.source_hint })}` : ''}</span>}</td></tr>)}</tbody></table></div>
    </details>
  );
}

export function Profile() {
  const { slug } = useParams();
  const { t, f, n, d, lang, period, cls, meta, sample } = useApp();
  const { data: o, error } = useApi(period && `/officials/${slug}?period=${period}`);
  usePageTitle(o?.full_name);
  if (!o || !meta) return <div className="wrap"><Status loading={!error} error={error} /></div>;
  const a = o.assessment, cur = o.appointments.filter((x) => !x.end_date), past = o.appointments.filter((x) => x.end_date);
  const reason = (r) => t(`reason.${r.code}`, { days: r.days, required: r.required, criterion: r.criterion ? f(meta.criteria.find((x) => x.code === r.criterion), 'name') : '', coverage: r.coverage !== undefined ? n(r.coverage, 0) : '' });
  const facts = (k) => o.facts.filter((x) => x.kind === k);
  const FactList = ({ kind }) => <div><h3>{t(`fact.${kind}`)}</h3>{facts(kind).length ? facts(kind).map((x, i) => <p key={i} style={{ margin: '8px 0' }}><b>{f(x, 'title')}</b><br />{(x.organization || x.year_end) && <>{[x.organization, x.field, [x.year_start, x.year_end].filter(Boolean).join('\u2013')].filter(Boolean).join(', ')}<br /></>}<span className="small"><Source s={x.source} /></span></p>) : <p className="muted" style={{ marginTop: 6 }}>{t('profile.not_verified_yet')}</p>}</div>;
  const w = o.lhkpn[0], auto = [...o.achievements, ...o.weaknesses].some((x) => x.computed), em = cur.find((x) => x.emblem);
  return (
    <div className="wrap">
      <div className={`prof bleed ${{ coordinating: 't-red', minister: 't-blue', deputy: 't-yellow', cabinet_level: 't-ink' }[(cur[0] ?? past[0])?.category] ?? 't-ink'}`}>
        <Photo o={o} size="hero" />
        <div>
          {em && o.photo && <div style={{ marginBottom: 14 }}><Emblem e={em.emblem} name={f(em, 'inst')} size={64} /></div>}
          <h1>{o.full_name}</h1>
          {(cur.length ? cur : past.slice(0, 1)).map((x) => <p className="post" key={x.id}>{f(x, 'title')}<br /><span className="muted small">{x.end_date ? `${d(x.start_date)} \u2013 ${d(x.end_date)}. ${f(x, 'end_reason')}` : `${t('profile.since')} ${d(x.start_date)}`}</span></p>)}
          {!o.active && <p className="note"><b>{t('profile.former')}</b>{t('profile.former_note')}</p>}
          <div className="row" style={{ marginTop: 20 }}>{!__PREVIEW__ && <a className="btn" href={reportUrl(`official/${o.slug}.pdf`, { lang, period })}>{t('profile.download')}</a>}{o.active && <Link className="btn" to={`/bandingkan?s=${o.slug}`}>{t('profile.compare')}</Link>}</div>
          {o.photo && <p className="small muted" style={{ marginTop: 14 }}>{o.photo.credit && `${t('photo.credit')}: ${o.photo.credit}. `}{o.photo.source_url && <a href={o.photo.source_url} target="_blank" rel="noopener noreferrer">{t('photo.source')}</a>}</p>}
        </div>
        <div className="scorebox plate"><PeriodSelect />
          <p className={a.overall === null ? 'big none' : 'big'} style={{ margin: '16px 0 8px' }}>{a.overall === null ? cls('insufficient') : n(a.overall)}</p>{a.overall !== null && <Badge code={a.classification} />}
          <dl className="facts">{a.provisional && <div><dt>{t('profile.institution')}</dt><dd>{f(a.institution, 'name')}</dd></div>}{a.provisional && a.carried && <div><dt>{t(`profile.carried_${a.carried}`)}</dt><dd>{d(a.post_start)}</dd></div>}<div><dt>{t('score.completeness')}</dt><dd>{n(a.completeness)}%</dd></div>{!a.provisional && a.collected > a.completeness && <div><dt>{t('profile.collected')}</dt><dd>{n(a.collected)}%</dd></div>}{!a.provisional && <div><dt>{t('profile.tenure')}</dt><dd>{a.tenure_days === null ? t('common.unknown') : t('common.days', { n: a.tenure_days })}</dd></div>}{a.assessed_post && !cur.some((x) => x.title_id === a.assessed_post.id) && <div><dt>{t('profile.assessed_as')}</dt><dd>{a.assessed_post[lang]}</dd></div>}{a.published && <div><dt>{t('profile.published')}</dt><dd>{d(a.published_at)}</dd></div>}</dl>
        </div>
      </div>
      <section className={a.scheme === 'proxy' && o.history.length > 1 ? 'blk two' : 'blk'}><div><h2>{t('profile.explanation')}</h2>{a.explanation ? <p style={{ maxWidth: '74ch', marginTop: 12 }}>{a.explanation[lang]}</p> : <ul style={{ margin: '12px 0 0', paddingLeft: 20, maxWidth: '74ch' }}>{a.reasons.map((r, i) => <li key={i}>{reason(r)}</li>)}</ul>}<PeriodNote /></div>{a.scheme === 'proxy' && o.history.length > 1 && <div><h2>{t('profile.history')}</h2><ScoreLine points={o.history} /></div>}</section>
      {o.notes.length > 0 && <section className="blk"><header><h2>{t('profile.notes')}</h2><p>{t('profile.notes_lead')}</p></header><ul className="notes">{o.notes.map((x, i) => <li key={i} className={x.kind}><p>{f(x, 'text')}</p><span className="small"><Source s={x.source} /></span></li>)}</ul></section>}
      <section className="blk"><header><h2>{t(a.scheme === 'proxy' ? 'profile.criteria_proxy' : 'profile.criteria')}</h2><p>{t('profile.criteria_note')}</p></header>{a.criteria.map((c) => <Criterion key={c.code} c={c} />)}</section>
      <section className="blk two">
        <div><h2>{t('profile.dimensions')}</h2><p className="muted">{t('profile.dimensions_note')}</p><Bars rows={Object.entries(a.dimensions).map(([k, v]) => ({ key: k, label: t(`dimension.${k}`), value: v.score, tone: tone(v.score, meta.bands), empty: t('common.no_data'), title: `${t('table.coverage')} ${n(v.coverage, 0)}%` }))} format={(x) => n(x, 1)} /></div>
        {a.scheme === 'proxy' && a.overall !== null ? <div><h2>{t('profile.vs_median')}</h2><p className="muted">{t('profile.vs_note')}</p><table style={{ marginTop: 10 }}><thead><tr><th>{t('table.criterion')}</th><th className="r">{t('table.score')}</th><th className="r">{t('table.median')}</th><th className="r">{t('table.gap')}</th></tr></thead><tbody>{a.criteria.map((c) => { const g = c.score - c.median; return <tr key={c.code}><td>{f(c, 'name')}</td><td className="r">{n(c.score, 1)}</td><td className="r">{n(c.median, 1)}</td><td className="r" style={{ whiteSpace: 'nowrap', color: g < -0.05 ? '#B3141A' : g > 0.05 ? '#0A7A33' : undefined }}><b>{g > 0.05 ? '+' : ''}{n(g, 1)}</b></td></tr>; })}</tbody></table></div> : <div><h2>{t('profile.history')}</h2>{o.history.length ? <ScoreLine points={o.history} /> : <p className="muted" style={{ marginTop: 8 }}>{t('profile.no_history')}</p>}</div>}
      </section>
      <section className="blk two">
        <div className={auto ? 'two wide2' : 'stack'}><div><h2>{t(auto ? 'profile.strengths' : 'profile.achievements')}</h2>{o.achievements.length ? o.achievements.map((x, i) => <p key={i} style={{ marginTop: 10 }}>{f(x, 'text')}<br /><span className="small"><Source s={x.source} /></span></p>) : <p className="muted" style={{ marginTop: 8 }}>{t('profile.none_verified')}</p>}</div><div style={{ paddingTop: auto ? 0 : 14 }}><h2>{t(auto ? 'profile.gaps' : 'profile.weaknesses')}</h2>{o.weaknesses.length ? o.weaknesses.map((x, i) => <p key={i} style={{ marginTop: 10 }}>{f(x, 'text')}<br /><span className="small"><Source s={x.source} /></span></p>) : <p className="muted" style={{ marginTop: 8 }}>{t('profile.none_verified')}</p>}</div></div>
        {(o.commitments.length > 0 || a.scheme !== 'proxy') && <div><h2>{t('profile.commitments')}</h2>{o.commitments.length ? <table className="stackt" style={{ marginTop: 10 }}><thead><tr><th>{t('table.commitment')}</th><th>{t('table.due')}</th><th>{t('table.status')}</th></tr></thead><tbody>{o.commitments.map((c) => <tr key={c.id}><td>{f(c, 'title')}<div className="small"><Source s={c.source} /></div></td><td data-l={t('table.due')} style={{ whiteSpace: 'nowrap' }}>{c.due_on ? d(c.due_on) : '\u2013'}</td><td data-l={t('table.status')}>{t(`progress.${c.progress}`)}</td></tr>)}</tbody></table> : <p className="muted" style={{ marginTop: 8 }}>{t('profile.none_verified')}</p>}</div>}
      </section>
      <section className="blk"><header><h2>{t('profile.descriptive')}</h2><p>{t('profile.not_scored')}</p></header>
        {o.bio && <p style={{ maxWidth: '74ch', fontSize: 17 }}>{o.bio[lang]}</p>}
        <div className="two" style={{ rowGap: 34 }}>
          <div><h3>{t('profile.posts')}</h3>{o.appointments.map((x) => <p key={x.id} style={{ margin: '8px 0' }}><b>{f(x, 'title')}</b><br />{d(x.start_date)} {'\u2013'} {x.end_date ? d(x.end_date) : t('common.now')}{x.decree ? `, ${x.decree}` : ''}<br /><span className="small"><Source s={x.source} /></span></p>)}</div>
          {(o.party || facts('political').length > 0) && <div><h3>{t('profile.party')}</h3>{o.party ? <p style={{ margin: '8px 0' }}><b>{o.party.name === 'Nonpartai' ? t('common.nonparty') : o.party.name}</b><br /><span className="small"><Source s={o.party.source} /></span></p> : null}{facts('political').map((x, i) => <p key={i} style={{ margin: '8px 0' }}>{f(x, 'title')}{(x.year_start || x.year_end) && `, ${x.year_start ?? ''}\u2013${x.year_end ?? ''}`}<br /><span className="small"><Source s={x.source} /></span></p>)}</div>}
          {['education', 'public_position', 'career', 'business'].filter((k) => facts(k).length || k === 'education').map((k) => <FactList key={k} kind={k} />)}
        </div>
        <div style={{ marginTop: 34 }}><h3>{t('lhkpn.title')}</h3>{w ? <><div className="scroll"><table style={{ marginTop: 8, minWidth: 620 }}><thead><tr><th>{t('lhkpn.period')}</th><th>{t('lhkpn.filed')}</th><th className="r">{t('lhkpn.assets')}</th><th className="r">{t('lhkpn.debt')}</th><th className="r">{t('lhkpn.net')}</th><th>{t('table.source')}</th></tr></thead><tbody>{o.lhkpn.map((x, i) => <tr key={i}><td>{x.report_year}</td><td style={{ whiteSpace: 'nowrap' }}>{x.report_date ? d(x.report_date) : '\u2013'}</td><td className="r">{rupiah(x.total_assets, lang)}</td><td className="r">{rupiah(x.liabilities, lang)}</td><td className="r"><b>{x.rounded && `${t('lhkpn.about')} `}{rupiah(x.net_wealth, lang)}</b></td><td><Source s={x.source} /></td></tr>)}</tbody></table></div>{!sample && <p className="small muted" style={{ marginTop: 8 }}>{t('lhkpn.note')}</p>}</> : <p className="muted" style={{ marginTop: 6 }}>{t('lhkpn.none')}</p>}</div>
      </section>
    </div>
  );
}

/** One row per institution. Proxy scores belong here first, the officials only inherit them. */
export function Institutions() {
  const { t, f, n, cls, dataset, period, meta } = useApp();
  usePageTitle(t('nav.institutions'));
  const [sp, setSp] = useSearchParams(); const g = (k) => sp.get(k) ?? '';
  const set = (k, v) => { const x = new URLSearchParams(sp); if (v) x.set(k, v); else x.delete(k); setSp(x, { replace: true }); };
  const { data, error } = useApi(period && `/officials?${qs({ dataset, period })}`), list = useApi(period && `/institutions?${qs({ dataset, period })}`);
  const rows = useMemo(() => {
    if (!data || !list.data) return [];
    const term = g('q').toLowerCase();
    const xs = joined(list.data, data.items).filter((i) => (!g('sector') || i.sector === g('sector')) && (!g('class') || i.a?.classification === g('class')) && (!term || `${i.name_id} ${i.name_en} ${i.os.map((o) => o.full_name).join(' ')}`.toLowerCase().includes(term)));
    const s = g('sort') || 'group', v = (x) => x.a?.overall ?? null, head = (x) => Number(x.kind !== 'coordinating');
    return xs.sort((a, b) => (s === 'group' ? SECTORS.indexOf(a.sector) - SECTORS.indexOf(b.sector) || head(a) - head(b) : 0) || (s === 'name' ? 0 : (v(a) === null) - (v(b) === null) || (s === 'low' ? v(a) - v(b) : v(b) - v(a))) || f(a, 'name').localeCompare(f(b, 'name')));
  }, [data, list.data, sp, f]);
  const prov = rows.some((x) => x.a?.provisional), grouped = !g('sort') || g('sort') === 'group';
  const groups = grouped ? SECTORS.map((c) => [c, rows.filter((x) => x.sector === c)]).filter(([, xs]) => xs.length) : [['all', rows]];
  return (
    <div className="wrap">
      <div className="head bleed t-ink"><div><h1>{t('inst.title')}</h1><p>{t('inst.lead')}</p><p style={{ marginTop: 16 }}><Link className="btn" to="/bandingkan/institusi">{t('cmp.open_inst')}</Link></p></div><PeriodSelect /></div>
      <div className="filters">
        <label className="field grow"><span>{t('common.search')}</span><input type="search" value={g('q')} onChange={(e) => set('q', e.target.value)} placeholder={t('inst.search_ph')} /></label>
        <label className="field"><span>{t('dir.sector')}</span><select value={g('sector')} onChange={(e) => set('sector', e.target.value)}><option value="">{t('common.all')}</option>{SECTORS.map((c) => <option key={c} value={c}>{t(`sector.${c}`)}</option>)}</select></label>
        <label className="field"><span>{t('dir.class')}</span><select value={g('class')} onChange={(e) => set('class', e.target.value)}><option value="">{t('common.all')}</option>{CLASS_ORDER.map((c) => <option key={c} value={c}>{cls(c)}</option>)}</select></label>
        <label className="field"><span>{t('dir.sort')}</span><select value={g('sort') || 'group'} onChange={(e) => set('sort', e.target.value)}>{['group', 'high', 'low', 'name'].map((s) => <option key={s} value={s}>{t(`inst.sort_${s}`)}</option>)}</select></label>
      </div>
      <Status loading={!data || !list.data} error={error ?? list.error} />
      {data && list.data && <p className="muted small" role="status">{t('inst.count', { n: rows.length })}</p>}
      <PeriodNote />{prov && <p className="muted small" style={{ marginBottom: 20 }}>{t('inst.note')}</p>}
      {rows.length > 0 && <table className="insts"><thead><tr><th style={{ width: 118 }} /><th>{t('inst.name')}</th><th style={{ width: '30%' }}>{t('table.score')}</th><th style={{ width: '32%' }}>{t('inst.officials')}</th></tr></thead>{groups.map(([key, xs]) => <tbody key={key}>{key !== 'all' && <tr className="grp"><td colSpan="4"><h2>{t(`sector.${key}`)}</h2><span>{t('inst.count', { n: xs.length })}</span></td></tr>}{xs.map((x) => <tr key={x.code}><td><Emblem e={x.emblem} name={f(x, 'name')} size={62} wide={1.65} /></td><td className="nm"><b>{f(x, 'name')}</b></td><td className="sc">{x.a && x.a.overall !== null ? <><b className="v">{n(x.a.overall)}</b><Badge code={x.a.classification} short /><span className="btrack"><i className={tone(x.a.overall, meta?.bands ?? [])} style={{ width: `${x.a.overall}%` }} /></span></> : <span className="muted">{t('common.no_data')}</span>}</td><td className="of small">{x.os.map((o, i) => <span key={o.slug}>{i > 0 && ', '}<Link to={`/kabinet/${o.slug}`}>{o.full_name}</Link></span>)}</td></tr>)}</tbody>)}</table>}
      {data && list.data && !rows.length && <Status empty={t('dir.empty')} />}
    </div>
  );
}

const MAX = 4;
const fmtId = (sp) => (sp.get('s') ?? '').split(',').filter(Boolean).slice(0, MAX);
const NoData = () => { const { t } = useApp(); return <span className="muted">{t('cmp.none')}</span>; };
/** Each source once, by the name of its publisher. */
const Sources = ({ xs }) => { const u = [...new Map(xs.filter((s) => s?.url).map((s) => [s.url, s])).values()]; return u.length > 0 && <p className="src">{u.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noopener noreferrer" title={s.title}>{s.publisher ?? s.title}</a></span>)}</p>; };

function CompareHead({ inst, children }) {
  const { t } = useApp();
  return <><div className="head bleed t-yellow"><div><h1>{t(inst ? 'cmp.inst_title' : 'cmp.title')}</h1><p>{t(inst ? 'cmp.inst_lead' : 'cmp.lead', { n: MAX })}</p></div><PeriodSelect /></div>
    <nav className="tabs" aria-label={t('cmp.tabs')}><Link to="/bandingkan" aria-current={inst ? undefined : 'page'}>{t('cmp.tab_officials')}</Link><Link to="/bandingkan/institusi" aria-current={inst ? 'page' : undefined}>{t('cmp.tab_inst')}</Link></nav>{children}</>;
}
function Adder({ label, full, value, options, onAdd }) {
  const { t } = useApp(), stop = value.length >= MAX;
  return <div className="filters"><label className="field grow"><span>{label}</span><select value="" disabled={stop} onChange={(e) => onAdd(e.target.value)}><option value="">{stop ? full : t('cmp.choose')}</option>{options.filter(([k]) => !value.includes(k)).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label></div>;
}

/** Officials: who they are. The only score shown is the total of the institution they lead. */
export function Compare() {
  const { t, f, dataset, period } = useApp();
  usePageTitle(t('cmp.title'));
  const [sp, setSp] = useSearchParams(), slugs = fmtId(sp);
  const set = (xs) => setSp(xs.length ? { s: xs.join(',') } : {}, { replace: true });
  const { data } = useApi(period && `/officials?${qs({ dataset, period })}`);
  return (
    <div className="wrap">
      <CompareHead><Adder label={t('cmp.add')} full={t('cmp.full', { n: MAX })} value={slugs} onAdd={(x) => set([...slugs, x])} options={(data?.items ?? []).map((x) => [x.slug, `${x.full_name}, ${f(x, 'title')}`])} /></CompareHead>
      {!slugs.length ? <Status empty={t('cmp.empty')} /> : <CompareTable key={slugs.join()} slugs={slugs} remove={(s) => set(slugs.filter((x) => x !== s))} period={period} />}
    </div>
  );
}
const LEVEL = { S3: 0, S2: 1, S1: 2 };
function CompareTable({ slugs, remove, period }) {
  const res = slugs.map((s) => useCompareOne(s, period));
  const { t, f, n, d, lang, meta } = useApp();
  const bad = res.find((r) => r.error);
  if (bad || res.some((r) => !r.data) || !meta) return <Status loading={!bad} error={bad?.error} />;
  const xs = res.map((r) => r.data), now = (o) => o.appointments.filter((x) => !x.end_date);
  const facts = (o, ...kinds) => o.facts.filter((x) => kinds.includes(x.kind)).sort((a, b) => (LEVEL[a.degree] ?? 3) - (LEVEL[b.degree] ?? 3));
  const Facts = ({ list, more }) => (list.length || more ? <><ul>{list.map((x, i) => <li key={i}>{f(x, 'title')}{x.organization && <span className="muted">{x.organization}</span>}{(x.year_start || x.year_end) && <span className="muted">{[...new Set([x.year_start, x.year_end].filter(Boolean))].join('\u2013')}</span>}</li>)}</ul><Sources xs={[more, ...list.map((x) => x.source)]} /></> : <NoData />);
  const row = (label, cell, cls) => <tr className={cls}><th scope="row">{label}</th>{xs.map((o) => <td key={o.slug}>{cell(o)}</td>)}</tr>;
  const has = (...k) => xs.some((o) => facts(o, ...k).length);
  return (
    <><div className="scroll"><table className="cmpt" style={{ '--n': xs.length }}>
      <thead><tr><td />{xs.map((o) => <th key={o.slug} scope="col"><div className="face"><Photo o={o} size="cmp" /></div><Link to={`/kabinet/${o.slug}`}>{o.full_name}</Link><button className="btn sm" onClick={() => remove(o.slug)} aria-label={`${t('cmp.remove')} ${o.full_name}`}>{t('cmp.remove')}</button></th>)}</tr></thead>
      <tbody>
        {row(t('profile.posts'), (o) => <ul>{now(o).map((x) => <li key={x.id}>{f(x, 'title')}<span className="muted">{t('profile.since')} {d(x.start_date)}</span></li>)}</ul>)}
        {row(t('cmp.score'), (o) => (o.assessment.overall === null ? <NoData /> : <><b className="big">{n(o.assessment.overall, 1)}</b><Badge code={o.assessment.classification} short /></>))}
        {row(t('fact.education'), (o) => <Facts list={facts(o, 'education')} />)}
        {has('career') && row(t('fact.career'), (o) => <Facts list={facts(o, 'career')} />)}
        {has('public_position') && row(t('fact.public_position'), (o) => <Facts list={facts(o, 'public_position')} />)}
        {row(t('profile.party'), (o) => (o.party || facts(o, 'political').length ? <>{o.party && <b className="sub">{o.party.name === 'Nonpartai' ? t('common.nonparty') : o.party.name}</b>}<Facts list={facts(o, 'political')} more={o.party?.source} /></> : <NoData />))}
        {has('business') && row(t('fact.business'), (o) => <Facts list={facts(o, 'business')} />)}
        {row(t('lhkpn.net'), (o) => { const w = o.lhkpn[0]; return w ? <><b>{w.rounded && `${t('lhkpn.about')} `}{rupiah(w.net_wealth, lang)}</b><span className="muted sub">{t('cmp.report', { y: w.report_year })}</span><Sources xs={[w.source]} /></> : <NoData />; })}
        {xs.some((o) => o.lhkpn[0]?.total_assets) && row(t('lhkpn.assets'), (o) => (o.lhkpn[0]?.total_assets ? rupiah(o.lhkpn[0].total_assets, lang) : <NoData />))}
        {xs.some((o) => o.lhkpn[0]?.liabilities) && row(t('lhkpn.debt'), (o) => (o.lhkpn[0]?.liabilities ? rupiah(o.lhkpn[0].liabilities, lang) : <NoData />))}
      </tbody></table></div><p className="muted small after">{t('cmp.score_note')}</p></>
  );
}
const useCompareOne = (s, period) => useApi(period && `/officials/${s}?period=${period}`);

/** Institutions: this is where scores are compared, aspect by aspect. */
export function CompareInstitutions() {
  const { t, f, n, num, d, dataset, period, meta } = useApp();
  usePageTitle(t('cmp.inst_title'));
  const [sp, setSp] = useSearchParams(), codes = fmtId(sp);
  const set = (xs) => setSp(xs.length ? { s: xs.join(',') } : {}, { replace: true });
  const { data, error } = useApi(period && `/officials?${qs({ dataset, period })}`), list = useApi(period && `/institutions?${qs({ dataset, period })}`);
  const all = useMemo(() => (data && list.data ? joined(list.data, data.items) : []), [data, list.data]);
  const xs = codes.map((c) => all.find((x) => x.code === c)).filter(Boolean), ready = data && list.data && meta;
  const mid = (get) => { const v = all.map(get).filter((x) => x !== null && x !== undefined).map(Number).sort((a, b) => a - b), h = v.length >> 1; return v.length ? (v.length % 2 ? v[h] : Math.round((v[h - 1] + v[h]) * 50) / 100) : null; };
  const part = (x, c) => (x.a?.criteria && !Array.isArray(x.a.criteria) ? x.a.criteria[c] : x.a?.criteria?.find((y) => y.code === c)?.score) ?? null;
  const bar = (v) => (v === null ? <NoData /> : <><b>{n(v, 1)}</b><span className="btrack"><i className={tone(v, meta.bands)} style={{ width: `${v}%` }} /></span></>);
  const row = (label, cell, median = null, cls) => <tr className={cls}><th scope="row">{label}</th>{xs.map((x) => <td key={x.code}>{cell(x)}</td>)}<td className="med">{median}</td></tr>;
  const total = mid((x) => x.a?.overall);
  return (
    <div className="wrap">
      <CompareHead inst><Adder label={t('cmp.inst_add')} full={t('cmp.inst_full', { n: MAX })} value={codes} onAdd={(x) => set([...codes, x])} options={[...all].sort((a, b) => f(a, 'name').localeCompare(f(b, 'name'))).map((x) => [x.code, f(x, 'name')])} /></CompareHead>
      {!codes.length ? <Status empty={t('cmp.inst_empty')} /> : !ready ? <Status loading={!(error ?? list.error)} error={error ?? list.error} /> : <>
        <div className="scroll"><table className="cmpt" style={{ '--n': xs.length + 1 }}>
          <thead><tr><td />{xs.map((x) => <th key={x.code} scope="col"><div className="face"><Emblem e={x.emblem} name={f(x, 'name')} size={64} wide={2} /></div><span>{f(x, 'name')}</span><button className="btn sm" onClick={() => set(codes.filter((c) => c !== x.code))} aria-label={`${t('cmp.remove')} ${f(x, 'name')}`}>{t('cmp.remove')}</button></th>)}<th scope="col" className="med">{t('cmp.median')}</th></tr></thead>
          <tbody>
            {row(t('cmp.total'), (x) => (x.a?.overall === null || x.a?.overall === undefined ? <NoData /> : <><b className="big">{n(x.a.overall, 1)}</b><Badge code={x.a.classification} short /></>), total !== null && <b className="big">{n(total, 1)}</b>)}
            {meta.criteria.map((c) => <tr key={c.code}><th scope="row">{f(c, 'name')} <span className="muted">{c.weight}%</span></th>{xs.map((x) => <td key={x.code}>{bar(part(x, c.code))}</td>)}<td className="med">{bar(mid((x) => part(x, c.code)))}</td></tr>)}
            {row(t('dir.sector'), (x) => t(`sector.${x.sector}`))}
            {row(t('cmp.cabinet_n'), (x) => <><b className="big">{x.os.length}</b><ul>{x.os.map((o) => <li key={o.slug}><Link to={`/kabinet/${o.slug}`}>{o.full_name}</Link></li>)}</ul></>)}
            {row(t('cmp.staff'), (x) => (x.staff && !x.staff.count ? <span className="muted">{f(x.staff, 'note')}</span> : x.staff ? <><b className="big">{num(x.staff.count)}</b><span className="muted sub">{t('cmp.staff_asof', { d: d(x.staff.as_of) })}</span>{f(x.staff, 'note') && <span className="muted sub">{f(x.staff, 'note')}</span>}<Sources xs={[x.staff.source]} /></> : <NoData />))}
          </tbody></table></div><p className="muted small after">{t('cmp.staff_note')}</p></>}
    </div>
  );
}

export function Changes() {
  const { t, f, d, dataset, period } = useApp();
  usePageTitle(t('nav.changes'));
  const ev = useApi(`/events?dataset=${dataset}`);
  const old = useApi(period && `/officials?${qs({ dataset, period, status: 'former' })}`);
  return (
    <div className="wrap">
      <div className="head bleed t-red"><div><h1>{t('chg.title')}</h1><p>{t('chg.lead')}</p></div></div>
      <section className="blk"><Status loading={ev.loading} error={ev.error} empty={ev.data?.length === 0 && t('chg.none')} /><ul className="tl">{(ev.data ?? []).map((e) => <li key={e.id}><time dateTime={e.event_date}>{d(e.event_date, { day: 'numeric', month: 'long', year: 'numeric' })}</time><div><h3>{f(e, 'title')}</h3><p>{f(e, 'detail')}</p><p className="small">{e.decree && `${e.decree}. `}<Source s={e.source} /></p></div></li>)}</ul></section>
      {old.data?.items.length > 0 && <section className="blk"><header><h2>{t('chg.archive')}</h2><p>{t('chg.archive_note')}</p></header><table className="stackt"><thead><tr><th>{t('table.name')}</th><th>{t('table.last_position')}</th><th>{t('table.start')}</th><th>{t('table.end')}</th><th>{t('table.note')}</th></tr></thead><tbody>{old.data.items.map((o) => <tr key={o.slug}><td><Link to={`/kabinet/${o.slug}`}>{o.full_name}</Link></td><td data-l={t('table.last_position')}>{f(o, 'title')}</td><td data-l={t('table.start')} style={{ whiteSpace: 'nowrap' }}>{d(o.start_date)}</td><td data-l={t('table.end')} style={{ whiteSpace: 'nowrap' }}>{d(o.end_date)}</td><td data-l={t('table.note')}>{f(o, 'end_reason')}</td></tr>)}</tbody></table></section>}
    </div>
  );
}

export function Methodology() {
  const { t, f, n, num, meta, dataset, lang } = useApp();
  usePageTitle(t('nav.method'));
  const inst = useApi(`/institutions?dataset=${dataset}`);
  const [code, setCode] = useState('');
  const ad = useApi(code && `/institutions/${code}/indicators`);
  if (!meta) return <div className="wrap"><Status loading /></div>;
  const inds = code && ad.data ? ad.data.indicators : meta.indicators;
  const r = meta.rules;
  return (
    <div className="wrap">
      <div className="head bleed t-blue"><div><h1>{t('met.title')}</h1><p>{t('met.lead')}</p></div><p className="muted small">{t('met.version', { v: meta.methodology_version.replace('-proxy', '') })}</p></div>
      <section className="blk"><header><h2>{t('met.weights')}</h2><p>{t('met.weights_note')}</p></header><div className="weights">{meta.criteria.map((c) => <div key={c.code} style={{ width: `${c.weight}%` }}><b>{c.weight}%</b>{f(c, 'name')}</div>)}</div></section>
      <section className="blk two">
        <div><h2>{t('met.bands')}</h2><table style={{ marginTop: 12 }}><thead><tr><th>{t('met.range')}</th><th>{t('table.class')}</th></tr></thead><tbody>{meta.bands.map((b, i) => <tr key={b.code}><td className="num">{i === meta.bands.length - 1 ? t('met.under', { n: meta.bands[i - 1].min }) : `${b.min} ${t('common.to')} ${i === 0 ? 100 : num(meta.bands[i - 1].min - 0.01)}`}</td><td><Badge code={b.code} /></td></tr>)}<tr><td>{t('met.no_score')}</td><td><Badge code="insufficient" /></td></tr></tbody></table></div>
        <div><h2>{t('met.rules')}</h2><ol style={{ paddingLeft: 20, marginTop: 12 }}>{[1, 2, 3, 4, 5, 6, 7].map((i) => <li key={i} style={{ marginBottom: 9 }}>{t(`met.${meta.scheme === 'proxy' ? 'p' : 'rule'}${i}`, { cov: r.minCriterionCoverage, min: r.minIndicatorsPerCriterion, days: r.minTenureDays })}</li>)}</ol></div>
      </section>
      <section className="blk"><header><h2>{t('met.indicators')}</h2><p>{t(meta.scheme === 'proxy' ? 'met.indicators_proxy' : 'met.indicators_note')}</p></header>
        <label className="field" style={{ maxWidth: 520, marginBottom: 18 }}><span>{t('met.pick')}</span><select value={code} onChange={(e) => setCode(e.target.value)}><option value="">{t('met.common')}</option>{(inst.data ?? []).map((i) => <option key={i.code} value={i.code}>{f(i, 'name')}</option>)}</select></label>
        {meta.criteria.map((c) => <div key={c.code} style={{ marginBottom: 30 }}><h3>{f(c, 'name')} <span className="muted">{c.weight}%</span></h3><p className="muted" style={{ margin: '4px 0 8px' }}>{bare(f(c, 'desc'))}</p><table className="stackt"><thead><tr><th style={{ width: '32%' }}>{t('table.indicator')}</th><th className="r">{t('table.weight')}</th><th>{t('table.dimension')}</th><th>{t('met.method')}</th><th style={{ width: '32%' }}>{t('met.guide')}</th></tr></thead><tbody>{inds.filter((i) => i.criterion_code === c.code).map((i) => <tr key={i.code}><td>{f(i, 'name')}<div className="small muted">{f(i, 'unit')}{i.adapted && `, ${t('met.adapted')}`}{!code && i.ministry_specific && `, ${t('met.specific')}`}</div></td><td data-l={t('table.weight')} className="r">{num(i.weight)}%</td><td data-l={t('table.dimension')}>{t(`dimension.${i.dimension_code}`)}</td><td data-l={t('met.method')}>{t(`method.${i.method}`)}</td><td data-l={t('met.guide')} className="small">{i.source_hint ? t('profile.look_in', { s: i.source_hint }) : f(i, 'guide')}</td></tr>)}</tbody></table></div>)}
      </section>
      <section className="blk two"><div><h2>{t('met.dimensions')}</h2><p style={{ marginTop: 10 }}>{t('met.dimensions_note')}</p>{meta.dimensions.map((x) => <p key={x.code} style={{ margin: '8px 0' }}><b>{f(x, 'name')}:</b> {bare(f(x, 'desc'))}</p>)}</div>
        <div><h2>{t('met.never')}</h2><p style={{ marginTop: 10 }}>{t('met.never_note')}</p></div></section>
    </div>
  );
}

export function Reports() {
  const { t, f, lang, dataset, period } = useApp();
  usePageTitle(t('nav.reports'));
  const { data } = useApi(period && `/officials?${qs({ dataset, period })}`);
  const [who, setWho] = useState('');
  const q = { dataset, period, lang };
  const Row = ({ title, note, children }) => <li><div><h3>{title}</h3><p>{note}</p></div><div className="row">{children}</div></li>;
  return (
    <div className="wrap">
      <div className="head bleed t-yellow"><div><h1>{t('rep.title')}</h1><p>{t('rep.lead')}</p></div><PeriodSelect /></div>
      <section className="blk"><ul className="dl">
        <Row title={t('rep.cabinet')} note={t('rep.cabinet_note')}><a className="btn" href={reportUrl('cabinet.pdf', q)}>PDF</a></Row>
        <Row title={t('rep.scores')} note={t('rep.scores_note')}><a className="btn" href={reportUrl('scores.xlsx', q)}>Excel</a><a className="btn" href={reportUrl('scores.csv', q)}>CSV</a></Row>
        <Row title={t('rep.member')} note={t('rep.member_note')}><select aria-label={t('rep.member')} value={who} onChange={(e) => setWho(e.target.value)} style={{ width: 280 }}><option value="">{t('cmp.choose')}</option>{(data?.items ?? []).map((x) => <option key={x.slug} value={x.slug}>{x.full_name}</option>)}</select>{who ? <a className="btn" href={reportUrl(`official/${who}.pdf`, q)}>PDF</a> : <button className="btn" disabled>PDF</button>}</Row>
        <Row title={t('rep.api')} note={t('rep.api_note')}><a className="btn" href={__STATIC__ ? `data/officials~dataset-${dataset}~period-${period}.json` : `/api/v1/officials?${qs({ dataset, period })}`} target="_blank" rel="noopener">JSON</a></Row>
      </ul></section>
    </div>
  );
}
