import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import RiskPanel from '../components/RiskPanel';
import MarkedEmail from '../components/MarkedEmail';
import FlagList from '../components/FlagList';
import DomainCard from '../components/DomainCard';
import NextSteps from '../components/NextSteps';
import { IconSpark } from '../components/Icons';
import { useHealth } from '../lib/HealthContext';
import { dateTime } from '../lib/format';
import { runMl } from '../engine/mlAdapter';
import { analyzeOffer } from '../engine/hybridAnalyzer';
import { SAMPLE_EMAILS } from '../data/sampleEmails';

const MAX = 20000;

function HeroChips() {
  const health = useHealth();
  const checks = health.data?.checks || [];
  const get = (id) => checks.find((c) => c.id === id);
  const model = get('model');
  const run = get('last_run');
  return (
    <div className="chips" aria-live="polite">
      {health.error && !health.data ? (
        <span className="chip"><span className="dot fail" /> Server offline. Start it with <code>python server/api.py</code></span>
      ) : (
        <>
          <span className="chip"><span className={`dot ${model ? model.status : ''}`} /> {model?.status === 'ok' ? 'Trained model ready' : model ? 'Model unavailable' : 'Checking model'}</span>
          {run && <span className="chip"><span className={`dot ${run.status}`} /> Pipeline: {run.detail}</span>}
          {health.data && <span className="chip">Status refreshed {dateTime(health.data.checked_at)}</span>}
        </>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [text, setText] = useState('');
  const [sender, setSender] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [activeFlag, setActiveFlag] = useState(null);
  const resultRef = useRef(null);

  const analyse = async () => {
    const clean = text.trim();
    if (!clean || busy) return;
    setBusy(true);
    setActiveFlag(null);
    const ml = await runMl(clean, sender);
    setResult(analyzeOffer(clean, sender, ml));
    setBusy(false);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const loadSample = (s) => {
    setText(s.text);
    setSender(s.sender || '');
    setResult(null);
    setActiveFlag(null);
  };

  const clear = () => { setText(''); setSender(''); setResult(null); setActiveFlag(null); };

  return (
    <>
      <section className="hero">
        <Logo size={84} className="logo-mark" />
        <h1>TrueOffer</h1>
        <p className="lede">
          Got an internship or job offer that feels too good to be true? Paste the email here. TrueOffer marks the warning signs,
          rates how risky it looks, and tells you what to do next.
        </p>
        <HeroChips />
      </section>

      <section className="workbench" aria-label="Check an offer">
        <div className="panel">
          <h2>Paste the offer</h2>
          <p className="panel-sub">Copy the whole email, including the subject and the sign-off.</p>

          <div className="field">
            <label htmlFor="sender">Sender's email address <span className="hint">(optional, but it enables the look-alike check)</span></label>
            <input id="sender" className="input" type="text" inputMode="email" autoComplete="off" placeholder="hr@company.com" value={sender} onChange={(e) => setSender(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="body">Email text</label>
            <textarea id="body" className="textarea" placeholder="Dear Candidate, we are pleased to offer you..." value={text} maxLength={MAX} onChange={(e) => setText(e.target.value)} />
            <div className="field-foot"><span>Your text is checked on this computer's server and is not stored.</span><span>{text.length.toLocaleString()} / {MAX.toLocaleString()}</span></div>
          </div>

          <div className="actions">
            <button className="btn primary" onClick={analyse} disabled={!text.trim() || busy}>
              <IconSpark width={20} height={20} /> {busy ? 'Analysing...' : 'Analyse offer'}
            </button>
            <button className="btn ghost" onClick={clear} disabled={!text && !sender && !result}>Clear</button>
          </div>

          <div className="field" style={{ marginTop: 22 }}>
            <label>Or try an example</label>
            <div className="sample-row">
              {SAMPLE_EMAILS.map((s) => (
                <button key={s.id} className="sample-btn" onClick={() => loadSample(s)} title={s.tag}>{s.name}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="panel" ref={resultRef} aria-live="polite">
          {!result && !busy && (
            <div className="empty">
              <svg viewBox="0 0 140 110" aria-hidden="true">
                <rect x="14" y="22" width="96" height="66" rx="14" fill="#E8EBFE" />
                <path d="M20 32l42 32 42-32" fill="none" stroke="#6272F0" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="106" cy="76" r="22" fill="#DCF5EC" stroke="#fff" strokeWidth="5" />
                <path d="M96 76l7 7 12-13" fill="none" stroke="#2DB892" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <h3>Your result will show up here</h3>
              <p>Paste an email and press Analyse offer. You will get a risk level, the exact phrases that worry us and the reason for each.</p>
            </div>
          )}
          {busy && (
            <div style={{ display: 'grid', gap: 14 }} aria-label="Analysing">
              <div className="skeleton" style={{ height: 28, width: '40%' }} />
              <div className="skeleton" style={{ height: 52, width: '85%' }} />
              <div className="skeleton" style={{ height: 14 }} />
              <div className="skeleton" style={{ height: 64 }} />
              <div className="skeleton" style={{ height: 64 }} />
              <div className="skeleton" style={{ height: 64 }} />
            </div>
          )}
          {result && !busy && <RiskPanel result={result} />}
        </div>
      </section>

      {result && !busy && (
        <>
          <section className="evidence" aria-label="Evidence">
            <div className="panel">
              <h2>What we marked in your email</h2>
              <p className="panel-sub">Select a highlight to see why it was flagged.</p>
              <MarkedEmail result={result} activeFlag={activeFlag} onPick={setActiveFlag} />
            </div>
            <div className="panel">
              <h2>Why it was flagged</h2>
              <p className="panel-sub">{result.flags.length} reason{result.flags.length === 1 ? '' : 's'}, strongest first.</p>
              <FlagList flags={result.flags} activeFlag={activeFlag} onPick={setActiveFlag} />
            </div>
          </section>

          <div style={{ marginTop: 22 }}><DomainCard domain={result.domainResult} /></div>

          <section className="panel" style={{ marginTop: 22 }}>
            <h2>What to do next</h2>
            <NextSteps steps={result.nextSteps} />
            <p className="panel-sub" style={{ marginTop: 16 }}>
              Curious how accurate the model is? See <Link to="/metrics">Model metrics</Link>. To see how it was built, open the <Link to="/pipeline">ML pipeline</Link>.
            </p>
          </section>
        </>
      )}
    </>
  );
}
