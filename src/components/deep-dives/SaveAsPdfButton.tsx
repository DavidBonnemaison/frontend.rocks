'use client';

import React from 'react';

export function SaveAsPdfButton() {
  return (
    <div className="deep-dive-pdf-action figure-controls">
      <button
        type="button"
        className="deep-dive-pdf-button mono"
        onClick={() => window.print()}
      >
        Save as PDF
      </button>
      <span className="deep-dive-pdf-hint meta">
        Uses your browser&apos;s print dialog. Choose &ldquo;Save as PDF&rdquo;.
      </span>
    </div>
  );
}
