'use client';

import React, { useMemo, useState } from 'react';
import { PieceBlock } from '@/components/ui/PieceBlock/PieceBlock';
import type { PieceColor } from '@/lib/design/piece-colors';
import type { GeometrySnapshot } from '@/lib/design/schematic-snapshot';
import { FAILURE_MODE_VALUES } from '@/lib/domain-constants';
import { formatFailureModeLabel, UI_STRINGS } from '@/lib/ui-strings';
import './AutopsyIndex.css';

export interface AutopsyIndexItem {
  id: string;
  caseNumber: number;
  title: string;
  symptom: string;
  failureMode: string;
  readingTimeMin: number;
  pieceColor: PieceColor;
  schematic: GeometrySnapshot | null;
  concepts: Array<{ id: string; title: string }>;
}

export function AutopsyIndexClient({ autopsies }: { autopsies: AutopsyIndexItem[] }) {
  const [selectedMode, setSelectedMode] = useState<string>('all');

  const filtered = useMemo(() => {
    if (selectedMode === 'all') return autopsies;
    return autopsies.filter((a) => a.failureMode === selectedMode);
  }, [autopsies, selectedMode]);

  return (
    <div className="stack">
      <div
        role="group"
        aria-label="Filter by failure mode"
        className="autopsies-filter-bar"
      >
        <button
          type="button"
          className="autopsies-filter-btn caps"
          onClick={() => setSelectedMode('all')}
          aria-pressed={selectedMode === 'all'}
        >
          {UI_STRINGS.autopsies.allFailureModes} ({autopsies.length})
        </button>

        {FAILURE_MODE_VALUES.map((mode) => {
          const count = autopsies.filter((a) => a.failureMode === mode).length;
          return (
            <button
              key={mode}
              type="button"
              className="autopsies-filter-btn caps"
              onClick={() => setSelectedMode(mode)}
              aria-pressed={selectedMode === mode}
            >
              {formatFailureModeLabel(mode)} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="meta autopsies-empty">
          No autopsies match the selected failure mode yet.
        </p>
      ) : (
        <div className="tiles">
          {filtered.map((a) => (
            <PieceBlock
              key={a.id}
              size="tile"
              titleAs="h2"
              color={a.pieceColor}
              number={`#${String(a.caseNumber).padStart(2, '0')}`}
              kicker={formatFailureModeLabel(a.failureMode)}
              title={a.title}
              dek={a.symptom}
              schematic={a.schematic}
              href={`/autopsies/${a.id}/`}
              viewTransitionName={`piece-${a.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
