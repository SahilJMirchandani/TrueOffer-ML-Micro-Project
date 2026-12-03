import React from 'react';

const COLORS = { precision: '#6272F0', recall: '#2DB892', f1: '#A78BFA', pr_auc: '#EE9440' };
export const METRIC_LABEL = { precision: 'Precision', recall: 'Recall', f1: 'F1', pr_auc: 'PR-AUC' };

/** Grouped horizontal bars with +/- one standard deviation whiskers. rows: [{label, values: {metric: {mean, std}}}] */
export function BarCompare({ rows, metrics = ['precision', 'recall', 'f1', 'pr_auc'], highlight }) {
  return (
    <div>
      <div className="swatches">
        {metrics.map((m) => <span key={m}><i style={{ background: COLORS[m] }} />{METRIC_LABEL[m]}</span>)}
        <span><i style={{ background: 'transparent', border: '2px solid rgba(30,35,64,.55)', width: 10, height: 10 }} />Whisker = spread across folds</span>
      </div>
      <div className="bar-group">
        {rows.map((r) => (
          <div className="bar-row" key={r.label}>
            <div className="lab"><b style={{ color: 'var(--ink)' }}>{r.label}</b>{highlight === r.label && <div><span className="tag ok" style={{ marginTop: 4 }}>Selected</span></div>}</div>
            <div className="bars-col">
              {metrics.map((m) => {
                const v = r.values[m];
                if (!v) return null;
                const w = Math.max(0, Math.min(1, v.mean)) * 100;
                return (
                  <div className="bar-line" key={m}>
                    <div className="bar" role="img" aria-label={`${r.label} ${METRIC_LABEL[m]} ${(v.mean * 100).toFixed(1)} percent`}>
                      <i style={{ width: `${w}%`, background: COLORS[m] }} />
                      {v.std > 0 && <span className="whisker" style={{ left: `${Math.min(100, (v.mean + v.std) * 100)}%` }} />}
                      {v.std > 0 && <span className="whisker" style={{ left: `${Math.max(0, (v.mean - v.std) * 100)}%` }} />}
                    </div>
                    <span className="bar-val">{(v.mean * 100).toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Generic line chart on a 0..1 square. series: [{name, color, points: [[x, y], ...]}] */
export function LineChart({ series, xLabel, yLabel, marker, diagonal, ariaLabel }) {
  const W = 520, H = 330, L = 52, R = 16, T = 14, B = 46;
  const px = (x) => L + x * (W - L - R);
  const py = (y) => T + (1 - y) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ');
  return (
    <svg className="svg-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
      {ticks.map((t) => (
        <g key={t}>
          <line className="grid" x1={L} x2={W - R} y1={py(t)} y2={py(t)} />
          <line className="grid" y1={T} y2={H - B} x1={px(t)} x2={px(t)} />
          <text x={L - 8} y={py(t) + 4} textAnchor="end">{t}</text>
          <text x={px(t)} y={H - B + 17} textAnchor="middle">{t}</text>
        </g>
      ))}
      {diagonal && <line x1={px(0)} y1={py(0)} x2={px(1)} y2={py(1)} stroke="#C9CFEA" strokeDasharray="5 5" strokeWidth="1.5" />}
      {series.map((s) => (
        <path key={s.name} d={path(s.points)} fill="none" stroke={s.color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {marker && (
        <g>
          <circle cx={px(marker.x)} cy={py(marker.y)} r="7.5" fill="#fff" stroke="#1E2340" strokeWidth="3" />
          <text x={px(marker.x) + (marker.x > 0.7 ? -12 : 12)} y={py(marker.y) + (marker.y > 0.8 ? 24 : -12)} textAnchor={marker.x > 0.7 ? 'end' : 'start'} style={{ fill: '#1E2340', fontWeight: 700 }}>{marker.label}</text>
        </g>
      )}
      <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle">{xLabel}</text>
      <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
    </svg>
  );
}

/** Precision / recall / F1 against the decision threshold, with the chosen threshold marked. */
export function ThresholdChart({ sweep, chosen }) {
  const W = 520, H = 320, L = 52, R = 16, T = 14, B = 46;
  const x0 = sweep[0].threshold, x1 = sweep[sweep.length - 1].threshold;
  const px = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const py = (y) => T + (1 - y) * (H - T - B);
  const line = (key) => sweep.map((p, i) => `${i ? 'L' : 'M'}${px(p.threshold).toFixed(1)},${py(p[key]).toFixed(1)}`).join(' ');
  const series = [['precision', COLORS.precision], ['recall', COLORS.recall], ['f1', COLORS.f1]];
  return (
    <div>
      <div className="swatches">{series.map(([k, c]) => <span key={k}><i style={{ background: c }} />{METRIC_LABEL[k]}</span>)}<span><i style={{ background: '#1E2340', width: 3, height: 14 }} />Chosen threshold</span></div>
      <svg className="svg-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Precision, recall and F1 across decision thresholds">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}><line className="grid" x1={L} x2={W - R} y1={py(t)} y2={py(t)} /><text x={L - 8} y={py(t) + 4} textAnchor="end">{t}</text></g>
        ))}
        {[0.1, 0.3, 0.5, 0.7, 0.9].map((t) => <text key={t} x={px(t)} y={H - B + 17} textAnchor="middle">{t}</text>)}
        {series.map(([k, c]) => <path key={k} d={line(k)} fill="none" stroke={c} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />)}
        <line x1={px(chosen)} x2={px(chosen)} y1={T} y2={H - B} stroke="#1E2340" strokeWidth="2" strokeDasharray="4 4" />
        <text x={px(chosen) + 6} y={T + 12} style={{ fill: '#1E2340', fontWeight: 700 }}>{chosen.toFixed(2)}</text>
        <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle">Decision threshold (fraud probability needed to flag)</text>
      </svg>
    </div>
  );
}

export function ConfusionGrid({ c }) {
  return (
    <div>
      <div className="cm" role="table" aria-label="Confusion matrix">
        <div />
        <div className="axis">Predicted genuine</div>
        <div className="axis">Predicted fraud</div>
        <div className="axis">Actually genuine</div>
        <div className="cell tn"><b>{c.tn.toLocaleString()}</b><small>Correctly left alone</small></div>
        <div className="cell fp"><b>{c.fp.toLocaleString()}</b><small>False alarms</small></div>
        <div className="axis">Actually fraud</div>
        <div className="cell fn"><b>{c.fn.toLocaleString()}</b><small>Scams missed</small></div>
        <div className="cell tp"><b>{c.tp.toLocaleString()}</b><small>Scams caught</small></div>
      </div>
    </div>
  );
}

export function TermBars({ terms, color }) {
  const max = Math.max(...terms.map((t) => Math.abs(t.weight)), 0.0001);
  return (
    <div className="terms">
      {terms.map((t) => (
        <div className="term" key={t.term}>
          <span title={t.term} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.term}</span>
          <span className="tbar"><i style={{ width: `${(Math.abs(t.weight) / max) * 100}%`, background: color }} /></span>
          <span className="tw">{t.weight > 0 ? '+' : ''}{t.weight.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}
