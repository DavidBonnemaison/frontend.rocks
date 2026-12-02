'use client';

import React, { useState } from 'react';
import type { PieceColor } from '@/lib/design/piece-colors';
import {
  engineVerdictLabel,
  verdictLabel,
  type EngineVerdict,
  type MythVerdict,
} from '@/lib/myths/verdict';

export interface MythTileItem {
  id: string;
  mythNumber: number;
  pieceColor: PieceColor;
  title: string;
  belief: string;
  verdict: MythVerdict;
  verdictByEngine: Record<'chromium' | 'firefox' | 'webkit', EngineVerdict>;
}

const FILTER_OPTIONS: ReadonlyArray<{ value: 'all' | MythVerdict; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'false', label: 'Myth' },
  { value: 'true', label: 'Holds up' },
  { value: 'engine-dependent', label: 'Depends on the engine' },
];

const ENGINE_LABELS: ReadonlyArray<{ key: 'chromium' | 'firefox' | 'webkit'; label: string }> = [
  { key: 'chromium', label: 'Chromium' },
  { key: 'firefox', label: 'Firefox' },
  { key: 'webkit', label: 'WebKit' },
];

export function MythFilterGrid({ items }: { items: MythTileItem[] }) {
  const [filter, setFilter] = useState<'all' | MythVerdict>('all');

  const visible = filter === 'all' ? items : items.filter((item) => item.verdict === filter);

  return (
    <div>
      <div className="myths-filter-bar" role="group" aria-label="Filter myths by verdict">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="myths-filter-btn"
            aria-pressed={filter === opt.value}
            onClick={() => setFilter(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="myths-empty">No myths match this verdict yet.</p>
      ) : (
        <div className="myths-grid" data-testid="myths-grid">
          {visible.map((item) => (
            <a
              key={item.id}
              href={`/myths/${item.id}/`}
              className="myth-tile"
              data-piece={item.pieceColor}
              data-verdict={item.verdict}
            >
              <div className="myth-tile-plate">
                <div className="myth-tile-top">
                  <span className="myth-tile-number mono">
                    #{String(item.mythNumber).padStart(2, '0')}
                  </span>
                  <span className={`myth-verdict-badge myth-verdict-badge--${item.verdict}`}>
                    {verdictLabel(item.verdict)}
                  </span>
                </div>
                <p className="myth-tile-belief">&ldquo;{item.belief}&rdquo;</p>
              </div>
              <div className="myth-tile-body">
                <div className="myth-tile-engines">
                  {ENGINE_LABELS.map((eng) => (
                    <span key={eng.key} className="myth-engine-pill">
                      <span>{eng.label}:</span>
                      <strong>{engineVerdictLabel(item.verdictByEngine[eng.key])}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
