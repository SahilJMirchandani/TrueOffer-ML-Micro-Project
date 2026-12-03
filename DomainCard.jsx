import React from 'react';
import { IconAt, IconShield, IconAlert } from './Icons';

export default function DomainCard({ domain }) {
  if (domain.status === 'NOT_PROVIDED') {
    return (
      <div className="panel domain-card">
        <span className="big-ico"><IconAt /></span>
        <div>
          <h2 style={{ fontSize: '1.2rem' }}>Sender check skipped</h2>
          <p className="panel-sub">Add the sender's email address to check it against official company domains. Look-alikes such as tcs-careers.in are one of the most common tricks.</p>
        </div>
      </div>
    );
  }
  const good = domain.status === 'TRUSTED_MATCH';
  const bad = domain.riskImpact >= 70;
  return (
    <div className={`panel domain-card ${good ? 'good' : bad ? 'bad' : ''}`}>
      <span className="big-ico">{good ? <IconShield /> : bad ? <IconAlert /> : <IconAt />}</span>
      <div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.2rem' }}>{domain.badge}</h2>
          <span className={`tag ${good ? 'ok' : bad ? 'domain' : 'muted'}`}>{domain.domain}</span>
        </div>
        <p style={{ marginTop: 6, color: 'var(--ink-2)' }}>{domain.verdict}</p>
        <div className="kv">
          {domain.company && <span>Company: <b>{domain.company}</b></span>}
          {domain.officialDomain && <span>Official domain: <b>{domain.officialDomain}</b></span>}
        </div>
        {domain.details?.length > 0 && (
          <ul className="plain">
            {domain.details.map((d, i) => <li key={i}>{d}</li>)}
          </ul>
        )}
        <p className="panel-sub" style={{ marginTop: 10 }}>This compares the sender with a curated list of company domains. A domain that is not on the list is reported as unknown, never as genuine.</p>
      </div>
    </div>
  );
}
