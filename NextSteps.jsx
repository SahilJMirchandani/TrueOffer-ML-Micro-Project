import React from 'react';

export default function NextSteps({ steps }) {
  return (
    <div className="steps">
      {steps.map((s) => (
        <div key={s.action} className={`step ${s.critical ? 'critical' : ''}`}>
          <strong>{s.action}</strong>
          <p>{s.description}</p>
        </div>
      ))}
    </div>
  );
}
