'use client';

import React, { useState } from 'react';

export interface ProofPanelTabsProps {
  officialContent: React.ReactNode;
  readerContent: React.ReactNode;
}

export function ProofPanelTabs({ officialContent, readerContent }: ProofPanelTabsProps) {
  const [activeTab, setActiveTab] = useState<'official' | 'reader'>('official');

  return (
    <div className="proof-panel-tabs">
      <div className="proof-panel-tablist" role="tablist" aria-label="Proof results views">
        <button
          type="button"
          role="tab"
          id="proof-tab-official"
          aria-selected={activeTab === 'official'}
          aria-controls="proof-tabpanel-official"
          className="proof-panel-tab"
          data-testid="proof-tab-official"
          onClick={() => setActiveTab('official')}
        >
          Official results
        </button>
        <button
          type="button"
          role="tab"
          id="proof-tab-reader"
          aria-selected={activeTab === 'reader'}
          aria-controls="proof-tabpanel-reader"
          className="proof-panel-tab"
          data-testid="proof-tab-reader"
          onClick={() => setActiveTab('reader')}
        >
          Reader reports
        </button>
      </div>

      <div
        id="proof-tabpanel-official"
        role="tabpanel"
        aria-labelledby="proof-tab-official"
        hidden={activeTab !== 'official'}
      >
        {officialContent}
      </div>

      <div
        id="proof-tabpanel-reader"
        role="tabpanel"
        aria-labelledby="proof-tab-reader"
        data-testid="reader-reports-panel"
        hidden={activeTab !== 'reader'}
      >
        {readerContent}
      </div>
    </div>
  );
}
