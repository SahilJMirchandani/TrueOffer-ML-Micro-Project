import React, { useEffect, useState } from 'react';
import { NavLink, Link, Route, Routes, useLocation } from 'react-router-dom';
import { HealthProvider, useHealth } from './lib/HealthContext';
import { timeOnly, dateTime } from './lib/format';
import Logo from './components/Logo';
import { IconDashboard, IconChart, IconFlow, IconX } from './components/Icons';
import Dashboard from './pages/Dashboard';
import Metrics from './pages/Metrics';
import Pipeline from './pages/Pipeline';

const PAGES = [
  { to: '/', title: 'Dashboard', sub: 'Paste an offer and check it', icon: IconDashboard },
  { to: '/metrics', title: 'Model metrics', sub: 'How accurate the model is and why we chose it', icon: IconChart },
  { to: '/pipeline', title: 'ML pipeline', sub: 'Data to trained model, with live health', icon: IconFlow }
];

function statusDot(health) {
  if (!health.data) return health.error ? 'fail' : '';
  return { healthy: 'ok', attention: 'warn', degraded: 'fail' }[health.data.status] || '';
}

function Topbar({ open, onToggle }) {
  const { pathname } = useLocation();
  const health = useHealth();
  const current = PAGES.find((p) => p.to === pathname) || PAGES[0];
  const dot = health.error && !health.data ? 'fail' : statusDot(health);
  const label = health.error ? 'Server offline' : health.data ? { healthy: 'All systems live', attention: 'Needs attention', degraded: 'Degraded' }[health.data.status] : 'Connecting';

  return (
    <header className="topbar">
      <button className="menu-btn" onClick={onToggle} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-menu">
        <span className={`bars ${open ? 'open' : ''}`}><i /><i /><i /></span>
      </button>
      <Link to="/" aria-label="TrueOffer home" style={{ display: 'flex' }}><Logo size={34} /></Link>
      <span className="page-name">{current.title}</span>
      <span className="spacer" />
      <button className="live-pill" onClick={health.refresh} title="Refresh status now">
        <span className={`dot ${dot}`} />
        <span className="live-label">{label}</span>
        {health.updatedAt && <span className="stamp-time">{timeOnly(health.updatedAt)}</span>}
      </button>
    </header>
  );
}

function Drawer({ open, onClose }) {
  const health = useHealth();
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;

  const checks = health.data?.checks || [];
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" id="site-menu" role="dialog" aria-modal="true" aria-label="Site menu">
        <div className="drawer-head">
          <Link to="/" className="drawer-brand" onClick={onClose}><Logo size={36} /> TrueOffer</Link>
          <button className="menu-btn close-btn" onClick={onClose} aria-label="Close menu"><IconX width={20} height={20} /></button>
        </div>
        {PAGES.map((p) => (
          <NavLink key={p.to} to={p.to} end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={onClose}>
            <span className="nav-ico"><p.icon /></span>
            <span><strong>{p.title}</strong><span className="sub">{p.sub}</span></span>
          </NavLink>
        ))}
        <div className="drawer-foot">
          <strong style={{ fontFamily: 'var(--display)' }}>System status</strong>
          {health.error && !health.data && <span>Server not reachable</span>}
          {checks.filter((c) => ['model', 'metrics', 'last_run'].includes(c.id)).map((c) => (
            <span className="row" key={c.id}><span className={`dot ${c.status}`} />{c.label}</span>
          ))}
          {health.data && <span className="stamp">Checked {dateTime(health.data.checked_at)}</span>}
        </div>
      </aside>
    </>
  );
}

function Shell() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo({ top: 0 }); }, [pathname]);

  return (
    <>
      <Topbar open={open} onToggle={() => setOpen((v) => !v)} />
      <Drawer open={open} onClose={() => setOpen(false)} />
      <main className="page">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/metrics" element={<Metrics />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </main>
      <footer className="footer">
        TrueOffer is a decision aid. A low score means no major warning signs were found, not that an offer is verified.
      </footer>
    </>
  );
}

export default function App() {
  return (
    <HealthProvider>
      <Shell />
    </HealthProvider>
  );
}
