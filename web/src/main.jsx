import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter, MemoryRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation, Link as RLink } from 'react-router-dom';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/source-serif-4/latin-600.css';
import './styles.css';
import { AppProvider, useApp, Status, Logo, LangSwitch } from './core.jsx';
import { Home, Institutions, Directory, Profile, Compare, CompareInstitutions, Changes, Methodology, Reports } from './pages.jsx';
const Admin = __STATIC__ ? () => null : lazy(() => import('./admin.jsx'));

function Shell() {
  const { t, p, sample, meta, metaError } = useApp();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const links = [['/', 'overview'], ['/kabinet', 'cabinet'], ['/institusi', 'institutions'], ['/bandingkan', 'compare'], ['/perombakan', 'changes'], ['/metodologi', 'method'], ['/laporan', 'reports']].filter(([to]) => !__PREVIEW__ || to !== '/laporan');
  return (
    <>
      <a className="skip" href="#main">{t('nav.skip')}</a>
      <header className="top"><div className="wrap">
        <RLink className="brand" to={p('/')}><Logo /><span><strong>ICPM</strong><small>Indonesia Cabinet Performance Monitor</small></span></RLink>
        <nav id="nav" className={open ? 'nav open' : 'nav'} aria-label={t('nav.label')}>{links.map(([to, k]) => <NavLink key={k} to={p(to)} end={to === '/'}>{t(`nav.${k}`)}</NavLink>)}</nav>
        <LangSwitch /><button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{t('nav.menu')}</button>
      </div></header>
      {sample && <div className="sample"><div className="wrap"><span><b>{t('sample.banner')}</b> {t('sample.note')}</span><RLink to="/">{t('sample.exit')}</RLink></div></div>}
      <main id="main">{metaError ? <div className="wrap"><Status error={metaError} /></div> : <Outlet />}</main>
      <footer className="foot"><div className="wrap"><div><strong>{t('foot.name')}</strong><p>{t('foot.independent')}</p></div><div className="row" style={{ gap: 20 }}>{!__STATIC__ && !sample && meta?.sample_enabled && <RLink to="/contoh">{t('foot.sample')}</RLink>}{!__STATIC__ && <RLink to="/admin">{t('foot.admin')}</RLink>}</div></div></footer>
    </>
  );
}
function NotFound() { const { t, p } = useApp(); return <div className="wrap"><div className="head"><div><h1>{t('error.not_found')}</h1><p><RLink to={p('/')}>{t('nav.overview')}</RLink></p></div></div></div>; }
const pages = <><Route index element={<Home />} /><Route path="kabinet" element={<Directory />} /><Route path="kabinet/:slug" element={<Profile />} /><Route path="institusi" element={<Institutions />} /><Route path="bandingkan" element={<Compare />} /><Route path="bandingkan/institusi" element={<CompareInstitutions />} /><Route path="perombakan" element={<Changes />} /><Route path="metodologi" element={<Methodology />} /><Route path="laporan" element={<Reports />} /></>;
// A plain host cannot rewrite addresses, so the static site keeps its routes after the hash.
const Router = __PREVIEW__ ? MemoryRouter : __STATIC__ ? HashRouter : BrowserRouter;
createRoot(document.getElementById('root')).render(
  <StrictMode><Router><AppProvider><Routes>
    <Route path="/admin/*" element={<Suspense fallback={<Status loading />}><Admin /></Suspense>} />
    {__STATIC__ ? <Route path="/contoh/*" element={<Navigate to="/" replace />} /> : <Route path="/contoh" element={<Shell />}>{pages}</Route>}
    <Route path="/" element={<Shell />}>{pages}<Route path="*" element={<NotFound />} /></Route>
  </Routes></AppProvider></Router></StrictMode>,
);
