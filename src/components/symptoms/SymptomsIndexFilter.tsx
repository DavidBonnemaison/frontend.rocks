'use client';

import React, { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button/Button';

const urlListeners = new Set<() => void>();

function subscribeUrl(cb: () => void): () => void {
  urlListeners.add(cb);
  if (typeof window !== 'undefined') window.addEventListener('popstate', cb);
  return () => {
    urlListeners.delete(cb);
    if (typeof window !== 'undefined') window.removeEventListener('popstate', cb);
  };
}

function getClientQ(): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('q') ?? '';
}

function getServerQ(): string {
  return '';
}

function replaceQ(q: string): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const trimmed = q.trim();
  if (trimmed) params.set('q', trimmed);
  else params.delete('q');
  const qs = params.toString();
  const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  window.history.replaceState(null, '', next);
  for (const listener of urlListeners) listener();
}

export interface SymptomsIndexFilterProps {
  totalCount: number;
  listId: string;
}

export function SymptomsIndexFilter({ totalCount, listId }: SymptomsIndexFilterProps) {
  const uid = useId().replace(/:/g, '');
  const query = useSyncExternalStore(subscribeUrl, getClientQ, getServerQ);
  const [visibleCount, setVisibleCount] = useState(totalCount);

  useEffect(() => {
    const list = document.getElementById(listId);
    if (!list) return;
    const needle = query.trim().toLowerCase();
    let count = 0;

    for (const child of Array.from(list.children)) {
      if (!(child instanceof HTMLElement)) continue;
      const hay = child.dataset.search ?? '';
      const visible = needle.length === 0 || hay.includes(needle);
      child.hidden = !visible;
      if (visible) count += 1;
    }

    const frame = requestAnimationFrame(() => setVisibleCount(count));
    return () => cancelAnimationFrame(frame);
  }, [listId, query]);

  return (
    <div className="symptoms-filter-bar">
      <div className="symptoms-filter-input-wrap">
        <label htmlFor={`symptoms-q-${uid}`} className="caps symptoms-filter-label">
          Filter symptoms
        </label>
        <input
          id={`symptoms-q-${uid}`}
          type="search"
          className="symptoms-filter-input meta"
          placeholder="Filter by error message, API, or symptom…"
          value={query}
          onChange={(e) => replaceQ(e.target.value)}
        />
      </div>
      <div className="symptoms-filter-status">
        <span className="caps symptoms-filter-count" aria-live="polite">
          {visibleCount} {visibleCount === 1 ? 'symptom' : 'symptoms'}
        </span>
        {query.trim().length > 0 ? (
          <Button variant="secondary" size="sm" onClick={() => replaceQ('')}>
            Reset
          </Button>
        ) : null}
      </div>
    </div>
  );
}
