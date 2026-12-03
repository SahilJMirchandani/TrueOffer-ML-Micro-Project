import React, { useEffect, useRef, useState } from 'react';
import { getPipelineStatus, runPipeline, getMetrics } from '../lib/api';
import { usePolling } from '../lib/usePolling';
import { useHealth } from '../lib/HealthContext';
import { dateTime, duration, int, pct, timeOnly } from '../lib/format';
import { IconPlay, IconCheck, IconAlert, IconRefresh } from '../components/Icons';

const STATE_LABEL = { idle: 'Idle', running: 'Running', succeeded: 'Succeeded', failed: 'Failed' };
const STATE_DOT = { idle: '', running: 'run', succeeded: 'ok', failed: 'fail' };

const ROADMAP = [
  ['Own email collection and a held-out email test set', 'The model is scored on job postings only, so there is no email-level score yet.'],
  ['Rule and sender signals as model features', 'Today they run next to the model in the app, and are shown with worked examples, not a benchmark.'],
  ['Random Forest and boosted-tree comparison', 'Three models are compared now: Logistic Regression, Naive Bayes and Linear SVM.'],
  ['Transformer model such as DistilBERT', 'A stretch goal that needs more compute and more email data.']
];

function Rail({ stages }) {
  return (
    <div className="rail" aria-hidden="true">
      {stages.map((s, i) => (
        <div key={s.id} className={`node ${s.status}`}>
          <span className="bubble">{s.status === 'done' ? <IconCheck width={16} height={16} strokeWidth={3} /> : s.status === 'failed' ? '!' : i + 1}</span>
          <span>{s.name}</span>
        </div>
      ))}
    </div>
  );
}

function Log({ lines }) {
  const ref = useRef(null);
  const stick = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lines]);
  const onScroll = () => {
    const el = ref.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };
  return (
    <div className="log" ref={ref} onScroll={onScroll} role="log" aria-live="off" tabIndex={0} aria-label="Pipeline log">
      {lines.length === 0 ? 'No output yet. Press "Run pipeline" to start.' : lines.map((l, i) => (
        <div key={i} className={/FAILED|Error|Traceback/.test(l) ? 'fail' : /COMPLETED|succeeded/i.test(l) ? 'ok' : ''}>{l || '\u00A0'}</div>
      ))}
    </div>
  );
}

export default function Pipeline() {
  const health = useHealth();
  const status = usePolling(getPipelineStatus, (d) => (d && d.state === 'running' ? 2000 : 6000));
  const metrics = usePolling(getMetrics, 15000);
  const [confirm, setConfirm] = useState(false);
  const [startError, setStartError] = useState('');
  const [starting, setStarting] = useState(false);

  const st = status.data;
  const running = st?.state === 'running';
  const stages = st?.stages || [];
  const doneCount = stages.filter((s) => s.status === 'done').length;
  const checks = health.data?.checks || [];
  const datasetMissing = checks.find((c) => c.id === 'dataset')?.status !== 'ok' && health.data;
  const m = metrics.data;

  const start = async () => {
    setConfirm(false);
    setStartError('');
    setStarting(true);
    try {
      await runPipeline();
      await status.refresh();
      health.refresh();
    } catch (e) {
      setStartError(e.message);
    } finally {
      setStarting(false);
    }
  };

  // when a run finishes, refresh the health checks and metrics so every page shows the new state
  const prev = useRef(null);
  useEffect(() => {
    if (prev.current === 'running' && st && st.state !== 'running') { health.refresh(); metrics.refresh(); }
    prev.current = st?.state;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st?.state]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ML pipeline</h1>
          <p>The path from the Kaggle data to the trained model, step by step. Run it here to retrain the model and watch each step as it happens.</p>
        </div>
        <div style={{ display: 'grid', gap: 8, justifyItems: 'end' }}>
          <button className="btn primary" onClick={() => setConfirm(true)} disabled={running || starting}>
            <IconPlay width={18} height={18} /> {running ? 'Pipeline running...' : 'Run pipeline'}
          </button>
          <span className="stamp" aria-live="polite">{status.updatedAt ? `Live | updated ${timeOnly(status.updatedAt)}` : 'Connecting'}</span>
        </div>
      </div>

      {status.error && !st && <div className="err">{status.error.message}</div>}
      {startError && <div className="err" role="alert">{startError}</div>}

      <section className="panel" aria-label="Pipeline progress">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className={`dot ${STATE_DOT[st?.state] || ''}`} />
            <h2 style={{ fontSize: '1.3rem' }}>{STATE_LABEL[st?.state] || 'Checking'}{running ? `: ${doneCount} of ${stages.length} steps done` : ''}</h2>
          </div>
          <span className="stamp">
            {st?.started_at ? `Last run started ${dateTime(st.started_at)}` : 'No run recorded yet'}
            {st?.duration_sec != null ? ` | took ${duration(st.duration_sec)}` : ''}
          </span>
        </div>
        {st?.state === 'failed' && st.error && <div className="err" role="alert"><b>The run stopped.</b> {st.error}</div>}
        <Rail stages={stages} />
      </section>

      <section className="pipe-layout">
        <div className="panel">
          <h2>Steps</h2>
          <p className="panel-sub">Each step runs the real scripts in the <code>ml/</code> folder.</p>
          <div className="stages">
            {stages.map((s, i) => (
              <div key={s.id} className={`stage ${s.status}`}>
                <span className="n">{s.status === 'done' ? <IconCheck width={18} height={18} strokeWidth={3} /> : s.status === 'failed' ? <IconAlert width={18} height={18} /> : i + 1}</span>
                <div>
                  <strong>{s.name}</strong>
                  <small>{s.description}</small>
                  {s.detail && <small className="detail">{s.detail}</small>}
                </div>
                <span className="dur">
                  {s.status === 'running' ? `${s.elapsed_sec ?? 0} s...` : s.duration_sec != null ? duration(s.duration_sec) : ''}
                  {s.status === 'pending' && <span style={{ color: 'var(--muted)' }}>waiting</span>}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 22 }}>
          <div className="panel">
            <h2>Pipeline health</h2>
            <p className="panel-sub">Checked every few seconds.</p>
            <div className="health">
              {checks.length === 0 && <div className="skeleton" style={{ height: 120 }} />}
              {checks.map((c) => (
                <div className="hrow" key={c.id}>
                  <span className={`dot ${c.status}`} />
                  <div><strong>{c.label}</strong><small>{c.detail}</small></div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2>Latest trained model</h2>
            {m ? (
              <div className="kv" style={{ display: 'grid', gap: 6, marginTop: 12 }}>
                <span>Model: <b>{m.model.name}</b></span>
                <span>Data: <b>{int(m.dataset.rows)}</b> postings, <b>{pct(m.dataset.fraud_rate, 2)}</b> fraudulent</span>
                <span>Split: <b>{int(m.dataset.train_rows)}</b> train, <b>{int(m.dataset.test_rows)}</b> test</span>
                <span>Threshold: <b>{m.model.threshold.toFixed(2)}</b></span>
                <span>Test F1: <b>{m.final_test.f1.toFixed(3)}</b>, recall <b>{pct(m.final_test.recall)}</b></span>
                <span>Metrics generated: <b>{dateTime(m.generated_at)}</b></span>
              </div>
            ) : <p className="panel-sub" style={{ marginTop: 10 }}>No metrics yet. Run the pipeline to create them.</p>}
          </div>
        </div>
      </section>

      <section className="panel" style={{ marginTop: 22 }}>
        <h2>Live log</h2>
        <p className="panel-sub">Output from the scripts, updated while the pipeline runs.</p>
        <Log lines={st?.log || []} />
      </section>

      <section className="panel" style={{ marginTop: 22 }}>
        <h2>Planned, not built yet</h2>
        <p className="panel-sub">What this pipeline does not do today. We list it so the results above are read in the right light.</p>
        <div className="roadmap">
          {ROADMAP.map(([t, d]) => <div className="road" key={t}><IconRefresh width={18} height={18} style={{ marginTop: 3, color: 'var(--muted)' }} /><div><b>{t}</b><span className="m">{d}</span></div></div>)}
        </div>
      </section>

      {confirm && (
        <div className="modal-wrap" onClick={() => setConfirm(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="runq" onClick={(e) => e.stopPropagation()}>
            <h3 id="runq">Run the full pipeline?</h3>
            <p>This retrains the model from the Kaggle file and replaces the saved model and the metrics. It usually takes a few minutes. The dashboard keeps using the current model until the new one is saved.</p>
            {datasetMissing && <div className="note">The Kaggle file <code>data/fake_job_postings.csv</code> was not found, so the run will stop at the first step until you download it.</div>}
            <div className="actions" style={{ justifyContent: 'flex-end' }}>
              <button className="btn ghost" onClick={() => setConfirm(false)}>Cancel</button>
              <button className="btn primary" onClick={start} autoFocus>Run pipeline</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
