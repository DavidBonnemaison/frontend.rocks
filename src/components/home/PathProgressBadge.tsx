'use client';

import React, { useSyncExternalStore } from 'react';
import { getExploredConcepts, getPathProgress, subscribeProgress } from '@/lib/progress';

const EMPTY: string[] = [];
let cachedExplored: string[] = EMPTY;

function getClientExplored(): string[] {
  const next = getExploredConcepts();
  if (
    next.length === cachedExplored.length &&
    next.every((id, idx) => id === cachedExplored[idx])
  ) {
    return cachedExplored;
  }
  cachedExplored = next;
  return cachedExplored;
}

function getServerExplored(): string[] {
  return EMPTY;
}

export interface PathProgressBadgeProps {
  conceptIds: string[];
}

export function PathProgressBadge({ conceptIds }: PathProgressBadgeProps) {
  const explored = useSyncExternalStore(
    subscribeProgress,
    getClientExplored,
    getServerExplored,
  );
  const progress = getPathProgress(conceptIds, explored);
  if (progress.completed === 0) return null;

  return (
    <span className="home-path-progress meta">
      {progress.completed}/{progress.total}
    </span>
  );
}
