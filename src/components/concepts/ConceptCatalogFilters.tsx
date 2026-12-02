'use client';

import React, { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button/Button';
import { SelectControl } from '@/components/ui/Instrument/SelectControl';
import { DOMAIN_VALUES, type Domain } from '@/lib/domain-constants';
import { formatDomainLabel } from '@/lib/ui-strings';

const BASELINE_LABELS = ['All', 'Widely available', 'Newly available', 'Limited'] as const;
type BaselineLabel = (typeof BASELINE_LABELS)[number];
type BaselineKey = 'all' | 'widely' | 'newly' | 'limited';

const LABEL_TO_KEY: Record<BaselineLabel, BaselineKey> = {
  All: 'all',
  'Widely available': 'widely',
  'Newly available': 'newly',
  Limited: 'limited',
};

const KEY_TO_LABEL: Record<BaselineKey, BaselineLabel> = {
  all: 'All',
  widely: 'Widely available',
  newly: 'Newly available',
  limited: 'Limited',
};

const urlListeners = new Set<() => void>();

function subscribeUrlSearch(cb: () => void): () => void {
  urlListeners.add(cb);
  if (typeof window !== 'undefined') {
    window.addEventListener('popstate', cb);
  }
  return () => {
    urlListeners.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener('popstate', cb);
    }
  };
}

function getClientUrlSearch(): string {
  return typeof window !== 'undefined' ? window.location.search : '';
}

function getServerUrlSearch(): string {
  return '';
}

function replaceUrlSearch(params: URLSearchParams): void {
  if (typeof window === 'undefined') return;
  const qs = params.toString();
  const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  window.history.replaceState(null, '', next);
  for (const listener of urlListeners) {
    listener();
  }
}

function parseFilterState(search: string): {
  domains: Domain[];
  baseline: BaselineKey;
  q: string;
} {
  const params = new URLSearchParams(search);
  const rawDomains = (params.get('domain') ?? '')
    .split(',')
    .map((d) => d.trim())
    .filter((d): d is Domain => (DOMAIN_VALUES as readonly string[]).includes(d));
  const rawBaseline = params.get('baseline') ?? 'all';
  const baseline: BaselineKey =
    rawBaseline === 'widely' || rawBaseline === 'newly' || rawBaseline === 'limited'
      ? rawBaseline
      : 'all';
  const q = params.get('q') ?? '';
  return { domains: Array.from(new Set(rawDomains)), baseline, q };
}

export interface ConceptCatalogFiltersProps {
  totalCount: number;
  listId: string;
}

export function ConceptCatalogFilters({ totalCount, listId }: ConceptCatalogFiltersProps) {
  const uid = useId().replace(/:/g, '');
  const search = useSyncExternalStore(subscribeUrlSearch, getClientUrlSearch, getServerUrlSearch);
  const state = useMemo(() => parseFilterState(search), [search]);
  const [visibleCount, setVisibleCount] = useState(totalCount);

  useEffect(() => {
    const list = document.getElementById(listId);
    if (!list) return;
    const domainSet = new Set<string>(state.domains);
    const needle = state.q.trim().toLowerCase();
    let count = 0;

    for (const child of Array.from(list.children)) {
      if (!(child instanceof HTMLElement)) continue;
      const itemDomain = child.dataset.domain ?? '';
      const itemBaseline = child.dataset.baseline ?? '';
      const itemTitle = child.dataset.title ?? '';

      const matchesDomain = domainSet.size === 0 || domainSet.has(itemDomain);
      const matchesBaseline = state.baseline === 'all' || itemBaseline === state.baseline;
      const matchesQuery = needle.length === 0 || itemTitle.includes(needle);

      const visible = matchesDomain && matchesBaseline && matchesQuery;
      child.hidden = !visible;
      if (visible) count += 1;
    }

    const frame = requestAnimationFrame(() => setVisibleCount(count));
    return () => cancelAnimationFrame(frame);
  }, [listId, state]);

  const updateParams = (next: { domains: Domain[]; baseline: BaselineKey; q: string }) => {
    const params = new URLSearchParams();
    if (next.domains.length > 0) params.set('domain', next.domains.join(','));
    if (next.baseline !== 'all') params.set('baseline', next.baseline);
    if (next.q.trim().length > 0) params.set('q', next.q.trim());
    replaceUrlSearch(params);
  };

  const toggleDomain = (domain: Domain) => {
    const exists = state.domains.includes(domain);
    const nextDomains = exists
      ? state.domains.filter((d) => d !== domain)
      : [...state.domains, domain];
    updateParams({ ...state, domains: nextDomains });
  };

  const hasActiveFilter =
    state.domains.length > 0 || state.baseline !== 'all' || state.q.trim().length > 0;

  return (
    <section className="catalog-filters" aria-label="Filter concepts">
      <div className="catalog-domains" role="group" aria-label="Filter by domain">
        {DOMAIN_VALUES.map((domain) => {
          const pressed = state.domains.includes(domain);
          return (
            <button
              key={domain}
              type="button"
              className="catalog-domain-btn caps"
              aria-pressed={pressed}
              data-active={pressed ? 'true' : 'false'}
              onClick={() => toggleDomain(domain)}
            >
              {formatDomainLabel(domain)}
            </button>
          );
        })}
      </div>

      <div className="catalog-controls">
        <SelectControl
          id={`catalog-baseline-${uid}`}
          label="Baseline"
          options={[...BASELINE_LABELS]}
          value={KEY_TO_LABEL[state.baseline]}
          onChange={(label) => {
            const key = LABEL_TO_KEY[label as BaselineLabel] ?? 'all';
            updateParams({ ...state, baseline: key });
          }}
        />

        <div className="catalog-query-wrap">
          <label htmlFor={`catalog-query-${uid}`} className="caps catalog-query-label">
            Filter
          </label>
          <input
            id={`catalog-query-${uid}`}
            type="search"
            className="catalog-query-input meta"
            placeholder="Filter by title or keyword…"
            value={state.q}
            onChange={(e) => updateParams({ ...state, q: e.target.value })}
          />
        </div>

        <div className="catalog-status-wrap">
          <span className="caps catalog-count" aria-live="polite" data-testid="catalog-count">
            {visibleCount} {visibleCount === 1 ? 'concept' : 'concepts'}
          </span>
          {hasActiveFilter ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => updateParams({ domains: [], baseline: 'all', q: '' })}
            >
              Reset
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
