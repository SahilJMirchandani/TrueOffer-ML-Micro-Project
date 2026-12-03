import React, { useEffect, useRef } from 'react';

const BY = {
  RULES: { cls: 'rules', label: 'Rules' },
  ML: { cls: 'ml', label: 'Model' },
  BOTH: { cls: 'both', label: 'Rules + model' },
  DOMAIN: { cls: 'domain', label: 'Sender check' }
};

export default function FlagList({ flags, activeFlag, onPick }) {
  const refs = useRef({});
  useEffect(() => {
    if (activeFlag && refs.current[activeFlag]) refs.current[activeFlag].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeFlag]);

  if (!flags.length) {
    return <p className="panel-sub" style={{ marginTop: 12 }}>Nothing suspicious was found by any layer.</p>;
  }
  return (
    <div className="flags">
      {flags.map((f) => {
        const by = BY[f.detectedBy] || BY.RULES;
        return (
          <div
            key={f.id}
            ref={(el) => { refs.current[f.id] = el; }}
            className={`flag ${activeFlag === f.id ? 'active' : ''}`}
            onClick={() => onPick(f.id)}
          >
            <div className="flag-top">
              <div style={{ display: 'flex', gap: 10 }}>
                <span className={`sev ${f.severity}`} title={`Severity: ${f.severity.toLowerCase()}`} />
                <h3>{f.title}</h3>
              </div>
              <span className={`tag ${by.cls}`}>{by.label}</span>
            </div>
            <p>{f.explanation}</p>
            {f.advice && <div className="advice">{f.advice}</div>}
          </div>
        );
      })}
    </div>
  );
}
