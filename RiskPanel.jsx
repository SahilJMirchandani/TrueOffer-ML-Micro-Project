import React from 'react';
import { IconRules, IconBrain, IconAt } from './Icons';
import { pct } from '../lib/format';

const LEVEL = {
  LOW: { cls: 'low', label: 'Low risk' },
  MEDIUM: { cls: 'medium', label: 'Medium risk' },
  HIGH: { cls: 'high', label: 'High risk' }
};

export default function RiskPanel({ result }) {
  const lv = LEVEL[result.riskLevel];
  const { ruleResult, mlResult, domainResult } = result;
  const noSender = domainResult.status === 'NOT_PROVIDED';

  return (
    <div>
      <div className="risk-head">
        <span className={`risk-pill ${lv.cls}`}>{lv.label}</span>
        <span className="risk-score" aria-label={`Risk score ${result.compositeScore} out of 100`}>Score {result.compositeScore}/100</span>
      </div>
      <h2 className={`risk-title ${lv.cls}`}>{result.headline}</h2>

      <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.compositeScore} aria-label="Risk meter">
        <div className="meter-track">
          <span /><span /><span />
          <i className="meter-pin" style={{ left: `${Math.max(2, Math.min(98, result.compositeScore))}%` }} />
        </div>
        <div className="meter-labels"><span>Low</span><span>Medium</span><span>High</span></div>
      </div>

      <div className="layers">
        <div className={`layer ${ruleResult.flags.length ? 'hit' : ''}`}>
          <span className="ico"><IconRules width={20} height={20} /></span>
          <div>
            <strong>Rules</strong>
            <small>{ruleResult.flags.length ? `${ruleResult.flags.length} warning pattern${ruleResult.flags.length > 1 ? 's' : ''} found` : 'No known scam patterns found'}</small>
          </div>
          <span className="val">{ruleResult.score}</span>
        </div>

        <div className={`layer ${mlResult.available ? (mlResult.flagged ? 'hit' : '') : 'off'}`}>
          <span className="ico"><IconBrain width={20} height={20} /></span>
          <div>
            <strong>Trained model</strong>
            <small>
              {mlResult.available
                ? `${pct(mlResult.probability, 0)} fraud probability. ${mlResult.flagged ? 'Above' : 'Below'} the model's ${pct(mlResult.threshold, 0)} threshold`
                : 'Model offline, so this layer was skipped'}
            </small>
          </div>
          <span className="val">{mlResult.available ? mlResult.mlScore : '-'}</span>
        </div>

        <div className={`layer ${!noSender && domainResult.riskImpact >= 40 ? 'hit' : ''} ${noSender ? 'off' : ''}`}>
          <span className="ico"><IconAt width={20} height={20} /></span>
          <div>
            <strong>Sender domain</strong>
            <small>{noSender ? 'No sender address entered' : domainResult.badge}</small>
          </div>
          <span className="val">{noSender ? '-' : domainResult.riskImpact}</span>
        </div>
      </div>

      {!mlResult.available && (
        <div className="note">The trained model could not be reached ({mlResult.reason}). The result uses rules and the sender check only.</div>
      )}
      {result.forcedHigh && (
        <div className="note info">A strong rule hit or a spoofed sender sets the level to High, and the model cannot lower it.</div>
      )}
    </div>
  );
}
