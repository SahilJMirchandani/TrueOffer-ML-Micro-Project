import React, { useId } from 'react';

/** TrueOffer mark: an envelope with a verified seal. */
export default function Logo({ size = 40, className = '' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="TrueOffer logo">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6272F0" />
          <stop offset="1" stopColor="#A78BFA" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="19" fill={`url(#g${id})`} />
      <rect x="13" y="18" width="36" height="26" rx="6.5" fill="none" stroke="#fff" strokeWidth="3.6" />
      <path d="M15.5 22.5l15.5 12 15.5-12" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="47" cy="44" r="10.5" fill="#2DB892" stroke="#fff" strokeWidth="3.2" />
      <path d="M42.4 44.2l3.3 3.3 5.1-5.7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
