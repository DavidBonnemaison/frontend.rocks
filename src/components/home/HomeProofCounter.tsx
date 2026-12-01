import React from 'react';
import { getProofResults } from '@/lib/proof/results-loader';

function formatUtcTimestamp(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function HomeProofCounter() {
  const results = getProofResults();
  const provenCount = Object.values(results.claims).filter((c) => c.status === 'proven').length;
  const formattedRun = results.generatedAt ? formatUtcTimestamp(results.generatedAt) : null;

  if (provenCount === 0 || !formattedRun) {
    return null;
  }

  const chromium = results.engines.chromium;
  const firefox = results.engines.firefox;
  const webkit = results.engines.webkit;

  const counterStyle = {
    '--counter-target': provenCount,
  } as React.CSSProperties & Record<string, number>;

  return (
    <section
      className="home-proof-counter meta"
      aria-label="Proof verification status"
      data-testid="home-proof-counter"
    >
      <div className="home-proof-counter-stats">
        <span>
          <span className="home-proof-counter-num" style={counterStyle}>
            {provenCount}
          </span>{' '}
          CLAIMS PROVEN
        </span>
        {chromium ? (
          <>
            <span aria-hidden="true">·</span>
            <span>CHROMIUM {chromium}</span>
          </>
        ) : null}
        {firefox ? (
          <>
            <span aria-hidden="true">·</span>
            <span>FIREFOX {firefox}</span>
          </>
        ) : null}
        {webkit ? (
          <>
            <span aria-hidden="true">·</span>
            <span>WEBKIT {webkit}</span>
          </>
        ) : null}
        <span aria-hidden="true">·</span>
        <span>LAST RUN {formattedRun} UTC</span>
      </div>
      <a href="/proof/" className="home-proof-counter-link caps">
        How we prove it →
      </a>
    </section>
  );
}
