import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { getMetrics } from '../lib/api';
import { usePolling } from '../lib/usePolling';
import { pct, dateTime, int, timeOnly } from '../lib/format';
import { BarCompare, LineChart, ThresholdChart, ConfusionGrid, TermBars, METRIC_LABEL } from '../components/charts';
import { IconTarget, IconScale, IconBrain, IconRules, IconInfo, IconRefresh } from '../components/Icons';
import { SAMPLE_EMAILS } from '../data/sampleEmails';
import { runMl } from '../engine/mlAdapter';
import { analyzeOffer } from '../engine/hybridAnalyzer';

function LiveDemo() {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    const out = [];
    for (const s of SAMPLE_EMAILS) {
      const ml = await runMl(s.text, s.sender);
      const r = analyzeOffer(s.text, s.sender, ml);
      out.push({ s, ml, r });
    }
    setRows(out);
    setBusy(false);
  };

  return (
    <div className="panel">
      <h2>Why the app adds rules and a sender check</h2>
      <p className="panel-sub" style={{ maxWidth: '70ch' }}>
        The model learned from job postings, not emails, and it never sees the sender's address. Run the five example emails to see what each layer says on its own and what the combined system decides.
        This is a demonstration, not a benchmark.
      </p>
      <div className="actions"><button className="btn primary small" onClick={run} disabled={busy}><IconRefresh width={18} height={18} /> {busy ? 'Running...' : rows ? 'Run again' : 'Run the examples'}</button></div>
      {rows && (
        <div className="scroll-x" style={{ marginTop: 14 }}>
          <table className="t">
            <thead><tr><th>Example email</th><th>Model alone</th><th>Rules</th><th>Sender</th><th>Combined result</th></tr></thead>
            <tbody>
              {rows.map(({ s, ml, r }) => (
                <tr key={s.id}>
                  <td><b>{s.name}</b><div className="std">Expected: {s.expectedRisk.toLowerCase()}</div></td>
                  <td className="num">{ml.available ? <>{pct(ml.probability, 0)} <span className={`tag ${ml.flagged ? 'both' : 'muted'}`}>{ml.flagged ? 'flags' : s.expectedRisk === 'HIGH' ? 'misses' : 'not flagged'}</span></> : 'offline'}</td>
                  <td className="num">{r.layers.rules}</td>
                  <td className="num">{r.domainResult.status === 'NOT_PROVIDED' ? '-' : r.layers.domain}</td>
                  <td><span className={`tag ${r.riskLevel === 'HIGH' ? 'both' : r.riskLevel === 'MEDIUM' ? 'rules' : 'ok'}`}>{r.riskLevel.toLowerCase()}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Metrics() {
  const { data: m, error, loading, updatedAt, refresh } = usePolling(getMetrics, 15000);

  if (loading) {
    return <div style={{ display: 'grid', gap: 14 }}><div className="skeleton" style={{ height: 60, width: '45%' }} /><div className="skeleton" style={{ height: 130 }} /><div className="skeleton" style={{ height: 320 }} /></div>;
  }
  if (!m) {
    return (
      <div className="panel" style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.8rem' }}>No metrics yet</h1>
        <p className="panel-sub" style={{ margin: '10px auto 18px', maxWidth: '52ch' }}>{error?.message || 'reports/metrics.json was not found.'} Run the pipeline to train the model and create it.</p>
        <Link className="btn primary" to="/pipeline">Go to the ML pipeline</Link>
      </div>
    );
  }

  const ft = m.final_test;
  const dflt = m.default_cutoff_test;
  const rb = m.rule_baseline;
  const cv = m.cross_validation || [];
  const best = [...cv].sort((a, b) => b.f1.mean - a.f1.mean)[0];
  const steadiest = [...cv].sort((a, b) => a.f1.std - b.f1.std)[0];
  const ranked = [...cv].sort((a, b) => b.f1.mean - a.f1.mean);
  const fprAt = ft.confusion.fp / (ft.confusion.fp + ft.confusion.tn);
  const cvRows = ranked.map((r) => ({ label: r.model, values: { precision: r.precision, recall: r.recall, f1: r.f1, pr_auc: r.pr_auc } }));
  const baseRows = [
    { label: 'Rule baseline', values: { precision: { mean: rb.precision, std: 0 }, recall: { mean: rb.recall, std: 0 }, f1: { mean: rb.f1, std: 0 } } },
    { label: m.model.name, values: { precision: { mean: ft.precision, std: 0 }, recall: { mean: ft.recall, std: 0 }, f1: { mean: ft.f1, std: 0 } } }
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Model metrics</h1>
          <p>How well the trained model finds fake offers, measured on data it never saw while learning. Every number on this page is computed from the saved model.</p>
        </div>
        <div className="stamp" aria-live="polite">
          <button className="btn ghost small" onClick={refresh}><IconRefresh width={16} height={16} /> Refresh</button>
          <div style={{ marginTop: 6 }}>Generated {dateTime(m.generated_at)}{updatedAt ? ` | checked ${timeOnly(updatedAt)}` : ''}</div>
        </div>
      </div>

      <section className="board" aria-label="Final test results">
        <div className="stat"><div className="num">{pct(ft.recall)}</div><div className="lab">Recall</div><div className="cap">{ft.confusion.tp} of {ft.confusion.tp + ft.confusion.fn} fake postings caught</div></div>
        <div className="stat"><div className="num">{pct(ft.precision)}</div><div className="lab">Precision</div><div className="cap">{ft.confusion.tp} of {ft.confusion.tp + ft.confusion.fp} flags were real scams</div></div>
        <div className="stat"><div className="num">{ft.f1.toFixed(3)}</div><div className="lab">F1 score</div><div className="cap">Balance of precision and recall</div></div>
        <div className="stat"><div className="num">{ft.pr_auc.toFixed(3)}</div><div className="lab">PR-AUC</div><div className="cap">Quality across all thresholds</div></div>
        <div className="stat"><div className="num">{ft.roc_auc.toFixed(3)}</div><div className="lab">ROC-AUC</div><div className="cap">Ranking quality, fraud vs genuine</div></div>
      </section>
      <p className="stamp" style={{ marginTop: 10 }}>
        Held-out test set: {int(m.dataset.test_rows)} postings, {m.dataset.test_fraud_rows} fraudulent. Accuracy is {pct(ft.accuracy, 2)}, but only {pct(m.dataset.fraud_rate, 1)} of postings are fraud, so a model that says "genuine" every time would score about {pct(1 - m.dataset.fraud_rate, 1)}. That is why we judge on recall, precision, F1 and PR-AUC.
      </p>

      <section className="section">
        <h2>Comparing the models</h2>
        <p className="lede">Each candidate was trained and scored with stratified 5-fold cross-validation on the training data, using the same folds. Bars show the average, whiskers show how much it moved between folds.</p>
        <div className="panel">
          <BarCompare rows={cvRows} highlight={best?.model} />
          <div className="scroll-x" style={{ marginTop: 18 }}>
            <table className="t">
              <thead><tr><th>Model</th><th>Precision</th><th>Recall</th><th>F1</th><th>PR-AUC</th></tr></thead>
              <tbody>
                {ranked.map((r) => (
                  <tr key={r.model} className={r.model === best.model ? 'best' : ''}>
                    <td><b>{r.model}</b> {r.model === best.model && <span className="tag ok">Selected</span>}</td>
                    {['precision', 'recall', 'f1', 'pr_auc'].map((k) => <td className="num" key={k}>{r[k].mean.toFixed(3)} <span className="std">+/- {r[k].std.toFixed(3)}</span></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Rule baseline versus the trained model</h2>
        <p className="lede">Both were scored on the same {int(m.dataset.test_rows)} held-out postings. The rule baseline is the keyword engine from the hackathon, which was written for scam emails. It fires only on fee demands, WhatsApp requests and similar phrases, which job postings rarely contain, so it is a weak benchmark on this data. That gap is also why the app uses the model next to the rules.</p>
        <div className="panel"><BarCompare rows={baseRows} metrics={['precision', 'recall', 'f1']} highlight={m.model.name} /></div>
      </section>

      <section className="section grid-2">
        <div className="panel">
          <div className="chart-title">What happened on the test set</div>
          <div className="chart-sub">At the chosen threshold of {m.model.threshold.toFixed(2)}</div>
          <ConfusionGrid c={ft.confusion} />
          <p className="panel-sub" style={{ marginTop: 14 }}>
            The model missed {ft.confusion.fn} of {ft.confusion.tp + ft.confusion.fn} scams and raised {ft.confusion.fp} false alarms among {int(ft.confusion.tn + ft.confusion.fp)} genuine postings ({pct(fprAt, 2)}).
          </p>
        </div>
        <div className="panel">
          <div className="chart-title">Choosing the threshold</div>
          <div className="chart-sub">A lower threshold catches more scams but raises more false alarms</div>
          <ThresholdChart sweep={m.threshold_sweep} chosen={m.model.threshold} />
          <p className="panel-sub" style={{ marginTop: 10 }}>
            The threshold was picked on a validation slice of the training data, not on the test set. At the default 0.50 cut-off the same model scores recall {pct(dflt.recall)} and precision {pct(dflt.precision)}.
          </p>
        </div>
      </section>

      <section className="section grid-2">
        <div className="panel">
          <div className="chart-title">Precision-recall curve</div>
          <div className="chart-sub">Higher and further right is better. The dot is our operating point.</div>
          <LineChart ariaLabel="Precision recall curve" xLabel="Recall" yLabel="Precision"
            series={[{ name: 'PR', color: '#6272F0', points: m.pr_curve }]}
            marker={{ x: ft.recall, y: ft.precision, label: `${ft.recall.toFixed(2)} / ${ft.precision.toFixed(2)}` }} />
        </div>
        <div className="panel">
          <div className="chart-title">ROC curve</div>
          <div className="chart-sub">The dashed line is guessing. The dot is our operating point.</div>
          <LineChart ariaLabel="ROC curve" xLabel="False positive rate" yLabel="True positive rate" diagonal
            series={[{ name: 'ROC', color: '#2DB892', points: m.roc_curve }]}
            marker={{ x: fprAt, y: ft.recall, label: `${fprAt.toFixed(3)} / ${ft.recall.toFixed(2)}` }} />
        </div>
      </section>

      <section className="section">
        <h2>What the model learned</h2>
        <p className="lede">Words and phrases with the largest weight in the Linear SVM (average over its 5 folds). Positive weights push toward fraud, negative toward genuine.</p>
        <div className="grid-2">
          <div className="panel"><div className="chart-title">Pushes toward fraud</div><div className="chart-sub">&nbsp;</div><TermBars terms={m.top_terms.fraud} color="#E9566E" /></div>
          <div className="panel"><div className="chart-title">Pushes toward genuine</div><div className="chart-sub">&nbsp;</div><TermBars terms={m.top_terms.genuine} color="#2DB892" /></div>
        </div>
      </section>

      <section className="section">
        <h2>Why we chose this model</h2>
        <div className="panel why">
          <div className="why-item"><span className="ico"><IconTarget width={20} height={20} /></span><div><strong>Best balance of precision and recall</strong>
            <p>{best.model} has the highest cross-validated F1 ({best.f1.mean.toFixed(3)}), ahead of {ranked.slice(1).map((r) => `${r.model} (${r.f1.mean.toFixed(3)})`).join(' and ')}. Its precision of {pct(best.precision.mean)} means few false alarms, and it finds {pct(best.recall.mean)} of fake postings.</p></div></div>
          <div className="why-item"><span className="ico"><IconScale width={20} height={20} /></span><div><strong>{steadiest.model === best.model ? 'Steady from fold to fold' : 'Reasonably steady from fold to fold'}</strong>
            <p>Its F1 moves by only {best.f1.std.toFixed(3)} between folds{steadiest.model === best.model ? ', the smallest spread of the three' : ''}, so the score is not a lucky split.</p></div></div>
          <div className="why-item"><span className="ico"><IconBrain width={20} height={20} /></span><div><strong>Probabilities we can tune</strong>
            <p>With probability calibration we could set the threshold where we want it. Moving from the 0.50 default to {m.model.threshold.toFixed(2)} changed test recall from {pct(dflt.recall)} to {pct(ft.recall)} and precision from {pct(dflt.precision)} to {pct(ft.precision)}.</p></div></div>
          <div className="why-item"><span className="ico"><IconRules width={20} height={20} /></span><div><strong>Readable and far ahead of the rules</strong>
            <p>A linear model lets us show which words matter, as in the chart above. On the same test set it catches {pct(ft.recall, 0)} of scams where the rule baseline catches {pct(rb.recall, 0)}.</p></div></div>
        </div>
        <div className="verdict">
          <h3>Verdict: the calibrated Linear SVM is the model inside TrueOffer</h3>
          <p>It gives the best F1 and PR-AUC on cross-validation, holds up on a test set it never saw, and explains itself through word weights. In the app it works as one layer, next to the rule patterns and the sender-domain check.</p>
        </div>
        <div className="panel" style={{ marginTop: 16 }}>
          <h2 style={{ fontSize: '1.15rem', display: 'flex', gap: 8, alignItems: 'center' }}><IconInfo width={20} height={20} /> What these numbers do not show</h2>
          <ul className="plain">{m.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      </section>

      <section className="section"><LiveDemo /></section>
    </>
  );
}
