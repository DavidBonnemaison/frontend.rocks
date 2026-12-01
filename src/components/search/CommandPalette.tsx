'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog/Dialog';
import { DomainLabel } from '@/components/ui/DomainLabel/DomainLabel';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden/VisuallyHidden';
import { track, trackOnce } from '@/lib/analytics';
import {
  searchItems as runWeightedSearch,
  type SearchItem,
  type SearchItemKind,
} from '@/lib/search';
import '@/components/ui/SearchField/SearchField.css';
import './CommandPalette.css';

export type { SearchItem };

let cachedSearchIndex: SearchItem[] | null = null;
let inflightSearchIndex: Promise<SearchItem[]> | null = null;

export async function loadSearchIndex(): Promise<SearchItem[]> {
  if (cachedSearchIndex) return cachedSearchIndex;
  if (!inflightSearchIndex) {
    inflightSearchIndex = fetch('/search-index.json')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load search index (${res.status})`);
        }
        return res.json() as Promise<SearchItem[]>;
      })
      .then((data) => {
        cachedSearchIndex = data;
        return data;
      })
      .catch((err) => {
        inflightSearchIndex = null;
        throw err;
      });
  }
  return inflightSearchIndex;
}

interface ResultGroup {
  id: string;
  label: string;
  items: SearchItem[];
}

const GROUP_ORDER: Array<{ kind: SearchItemKind; label: string }> = [
  { kind: 'symptom', label: 'Symptoms' },
  { kind: 'concept', label: 'Concepts' },
  { kind: 'autopsy', label: 'Autopsies' },
  { kind: 'vs', label: 'Compare' },
  { kind: 'lab', label: 'Labs' },
  { kind: 'agent', label: 'For Agents' },
];

function groupSearchResults(items: SearchItem[], query: string): ResultGroup[] {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    const commonSymptoms = items.filter((item) => item.kind === 'symptom').slice(0, 5);
    const startHere = items
      .filter((item) => item.kind === 'concept')
      .slice()
      .sort((a, b) => (b.inDegree ?? 0) - (a.inDegree ?? 0) || a.title.localeCompare(b.title))
      .slice(0, 5);
    const groups: ResultGroup[] = [];
    if (commonSymptoms.length > 0) {
      groups.push({ id: 'common-symptoms', label: 'Common symptoms', items: commonSymptoms });
    }
    if (startHere.length > 0) {
      groups.push({ id: 'start-here', label: 'Start here', items: startHere });
    }
    if (groups.length === 0 && items.length > 0) {
      groups.push({ id: 'suggested', label: 'Suggested', items: items.slice(0, 5) });
    }
    return groups;
  }

  const matched = runWeightedSearch(items, trimmed, 20);
  const byKind = new Map<SearchItemKind, SearchItem[]>();
  for (const item of matched) {
    const list = byKind.get(item.kind);
    if (list) list.push(item);
    else byKind.set(item.kind, [item]);
  }

  const groups: ResultGroup[] = [];
  for (const { kind, label } of GROUP_ORDER) {
    const groupItems = byKind.get(kind);
    if (groupItems && groupItems.length > 0) {
      groups.push({ id: kind, label, items: groupItems });
    }
  }
  return groups;
}

export interface CommandPaletteDialogProps {
  open: boolean;
  onClose(): void;
  initialQuery?: string;
}

export function CommandPaletteDialog({
  open,
  onClose,
  initialQuery = '',
}: CommandPaletteDialogProps) {
  const uid = useId().replace(/:/g, '');
  const titleId = `cmdk-title-${uid}`;
  const inputId = `cmdk-input-${uid}`;
  const listboxId = `cmdk-listbox-${uid}`;

  const [query, setQuery] = useState(initialQuery);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [items, setItems] = useState<SearchItem[]>(() => cachedSearchIndex ?? []);
  const [loading, setLoading] = useState(() => !cachedSearchIndex);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (cachedSearchIndex) return;
    let cancelled = false;
    loadSearchIndex()
      .then((data) => {
        if (!cancelled) {
          setItems(data);
          setLoadError(null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Unable to load search index. Please try again.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const groups = useMemo(() => groupSearchResults(items, query), [items, query]);
  const flatResults = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const clampedIdx = flatResults.length === 0 ? -1 : Math.min(selectedIdx, flatResults.length - 1);
  const activeOptionId = clampedIdx >= 0 ? `cmdk-opt-${uid}-${clampedIdx}` : undefined;

  useEffect(() => {
    if (!open || loading || loadError) return;
    if (query.trim().length === 0 || flatResults.length > 0) return;
    const timer = window.setTimeout(() => {
      trackOnce('search_zero_results');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [open, loading, loadError, query, flatResults.length]);

  const handleClose = useCallback(() => {
    if (query.trim().length >= 2) {
      track('search_query');
    }
    onClose();
  }, [query, onClose]);

  const navigateTo = useCallback(
    (item: SearchItem) => {
      track('search_query');
      if (item.kind === 'symptom') {
        track('symptom_search', item.id);
      }
      onClose();
      window.location.assign(item.href);
    },
    [onClose],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setSelectedIdx((i) => Math.min(flatResults.length - 1, i + 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatResults.length > 0) {
        setSelectedIdx((i) => Math.max(0, i - 1));
      }
    } else if (e.key === 'Enter' && clampedIdx >= 0 && flatResults[clampedIdx]) {
      e.preventDefault();
      navigateTo(flatResults[clampedIdx]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleClose();
    }
  };

  let runningIndex = 0;

  return (
    <Dialog open={open} onClose={handleClose} labelledBy={titleId} className="cmdk-dialog">
      <h2 id={titleId}>
        <VisuallyHidden>Search frontend.rocks</VisuallyHidden>
      </h2>

      <div className="cmdk-search-wrap">
        <label htmlFor={inputId}>
          <VisuallyHidden>Search concepts, symptoms, autopsies, or APIs</VisuallyHidden>
        </label>
        <div className="search-field cmdk-search-field" data-size="lg">
          <Search size={16} strokeWidth={1.5} aria-hidden="true" />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            className="search-field-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="API, symptom (e.g. z-index header, layout shift) or concept…"
          />
        </div>
      </div>

      <div className="cmdk-body">
        {loading ? (
          <div role="status" className="cmdk-status meta">
            Loading search index…
          </div>
        ) : loadError ? (
          <div role="alert" className="cmdk-status meta">
            {loadError}
          </div>
        ) : flatResults.length === 0 ? (
          <div role="status" className="cmdk-status meta">
            No match. Try a symptom, an API name, or an error message.
          </div>
        ) : (
          <div id={listboxId} role="listbox" aria-label="Search results" className="cmdk-listbox">
            {groups.map((group) => (
              <div key={group.id} role="group" aria-labelledby={`cmdk-grp-${uid}-${group.id}`} className="cmdk-group">
                <div id={`cmdk-grp-${uid}-${group.id}`} className="cmdk-group-label caps">
                  {group.label}
                </div>
                {group.items.map((item) => {
                  const idx = runningIndex++;
                  const selected = idx === clampedIdx;
                  return (
                    <a
                      key={`${item.kind}:${item.id}`}
                      id={`cmdk-opt-${uid}-${idx}`}
                      href={item.href}
                      role="option"
                      aria-selected={selected}
                      className="cmdk-option"
                      data-selected={selected ? 'true' : 'false'}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateTo(item);
                      }}
                    >
                      <span className="cmdk-option-head">
                        <span className="caps cmdk-option-kind">{item.badge}</span>
                        {item.kind === 'concept' && item.domain ? (
                          <DomainLabel domain={item.domain} />
                        ) : null}
                      </span>
                      <span className="cmdk-option-title">{item.title}</span>
                      <span className="cmdk-option-sub meta">{item.subtitle}</span>
                    </a>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}

export default CommandPaletteDialog;
