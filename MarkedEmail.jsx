import React from 'react';

/**
 * Shows the pasted email like a marked-up page. Peach = rule hit, lilac = model hit, rose = both.
 * Click a highlight to jump to its explanation.
 */
export default function MarkedEmail({ result, activeFlag, onPick }) {
  const { segments, rawText } = result;
  const flagFor = (s) => (s.ruleId ? s.ruleId : s.mlTerm ? 'ML_LANGUAGE' : null);
  const cls = { RULES: 'rules', ML: 'ml', BOTH: 'both' };

  if (!rawText) return null;
  return (
    <div>
      <div className="legend" aria-label="Highlight colours">
        <span><i className="key rules" /> Rule match</span>
        <span><i className="key ml" /> Model wording</span>
        <span><i className="key both" /> Both agree</span>
      </div>
      <div className="paper" tabIndex={0} aria-label="Your email with warning phrases highlighted">
        {segments.map((s, i) =>
          s.detectorType === 'NONE' ? (
            <React.Fragment key={i}>{s.text}</React.Fragment>
          ) : (
            <mark
              key={i}
              className={`mk ${cls[s.detectorType]} ${activeFlag && activeFlag === flagFor(s) ? 'active' : ''}`}
              onClick={() => onPick(flagFor(s))}
              onKeyDown={(e) => { if (e.key === 'Enter') onPick(flagFor(s)); }}
              tabIndex={0}
            >
              {s.text}
            </mark>
          )
        )}
      </div>
      {segments.every((s) => s.detectorType === 'NONE') && (
        <p className="panel-sub" style={{ marginTop: 10 }}>No phrases were highlighted. That means no known warning wording was found, not that the email is safe.</p>
      )}
    </div>
  );
}
