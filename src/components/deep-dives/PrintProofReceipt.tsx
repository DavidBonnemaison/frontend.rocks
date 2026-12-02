import React from 'react';
import { SITE_URL } from '@/lib/seo-exports';

export interface PrintProofReceiptProps {
  pageId: string;
  claimCount: number;
  engines: Record<string, string | undefined>;
  lastRunAt: string | null;
}

export function PrintProofReceipt({
  pageId,
  claimCount,
  engines,
  lastRunAt,
}: PrintProofReceiptProps) {
  const engineEntries = Object.entries(engines).filter(([, v]) => Boolean(v));
  const engineSummary =
    engineEntries.length > 0
      ? engineEntries.map(([k, v]) => `${k} ${v}`).join(' · ')
      : 'Chromium · Firefox · WebKit';
  const pageUrl = `${SITE_URL}/deep-dives/${pageId}/`;

  return (
    <aside className="deep-dive-print-receipt" aria-label="Proof receipt">
      <h2 className="deep-dive-print-receipt-title mono">Proof receipt</h2>
      <dl className="deep-dive-print-receipt-grid mono">
        <div>
          <dt>Claims verified</dt>
          <dd>{claimCount}</dd>
        </div>
        <div>
          <dt>Engines</dt>
          <dd>{engineSummary}</dd>
        </div>
        <div>
          <dt>Last run</dt>
          <dd>{lastRunAt ? lastRunAt.slice(0, 10) : 'Pending nightly run'}</dd>
        </div>
        <div>
          <dt>Canonical URL</dt>
          <dd>{pageUrl}</dd>
        </div>
      </dl>
    </aside>
  );
}
