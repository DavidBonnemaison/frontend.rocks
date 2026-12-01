'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { PASTE_YOUR_BUG_ENABLED } from '@/config/features';
import { Chip } from '@/components/ui/Chip/Chip';
import { track } from '@/lib/analytics';
import { searchItems, type SearchItem } from '@/lib/search';
import { loadSearchIndex } from '@/components/search/CommandPalette';
import '@/components/ui/SearchField/SearchField.css';

export const FR_PASTE_STORAGE_KEY = 'fr-paste';

export interface SymptomSearchQuickChip {
  id: string;
  label: string;
  href: string;
}

export interface SymptomSearchProps {
  quickChips: SymptomSearchQuickChip[];
  fallbackItems?: SearchItem[];
  pasteEnabled?: boolean;
}

export function isLongOrMultilinePaste(text: string): boolean {
  return text.length > 120 || text.includes('\n');
}

export function resolveSymptomSubmit(opts: {
  query: string;
  activeSuggestion: SearchItem | null;
  firstSuggestion: SearchItem | null;
  pasteEnabled: boolean;
  storage?: Pick<Storage, 'setItem'> | null;
}): { href: string; isPaste: boolean; symptomId?: string } {
  const raw = opts.query;
  const trimmed = raw.trim();

  if (opts.pasteEnabled && isLongOrMultilinePaste(raw)) {
    try {
      opts.storage?.setItem(FR_PASTE_STORAGE_KEY, raw);
    } catch {
      // Storage unavailable (private mode or quota exceeded)
    }
    return { href: '/debug/#paste', isPaste: true };
  }

  const chosen = opts.activeSuggestion ?? opts.firstSuggestion;
  if (chosen) {
    return {
      href: chosen.href,
      isPaste: false,
      symptomId: chosen.kind === 'symptom' ? chosen.id : undefined,
    };
  }

  return {
    href: trimmed ? `/symptoms/?q=${encodeURIComponent(trimmed)}` : '/symptoms/',
    isPaste: false,
  };
}

export function filterSymptomSuggestions(items: SearchItem[], query: string): SearchItem[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const pool = items.filter((item) => item.kind === 'symptom' || item.kind === 'concept');
  const matched = searchItems(pool, trimmed, 12);
  const symptoms = matched.filter((i) => i.kind === 'symptom');
  const concepts = matched.filter((i) => i.kind === 'concept');
  return [...symptoms, ...concepts].slice(0, 5);
}

export function SymptomSearch({
  quickChips,
  fallbackItems = [],
  pasteEnabled = PASTE_YOUR_BUG_ENABLED,
}: SymptomSearchProps) {
  const uid = useId().replace(/:/g, '');
  const inputId = `symptom-search-${uid}`;
  const listboxId = `symptom-listbox-${uid}`;

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [indexItems, setIndexItems] = useState<SearchItem[] | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const loadedRef = useRef(false);

  const ensureIndexLoaded = useCallback(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    loadSearchIndex()
      .then((data) => {
        setIndexItems(data);
      })
      .catch(() => {
        // Fall back to server-provided items
      });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [query]);

  const effectivePool = useMemo(() => {
    if (indexItems) {
      const hasContent = indexItems.some((i) => i.kind === 'symptom' || i.kind === 'concept');
      if (hasContent) return indexItems;
    }
    return fallbackItems;
  }, [indexItems, fallbackItems]);

  const suggestions = useMemo(
    () => filterSymptomSuggestions(effectivePool, debouncedQuery),
    [effectivePool, debouncedQuery],
  );

  const isListVisible = open && suggestions.length > 0;
  const activeOptionId =
    isListVisible && activeIdx >= 0 && activeIdx < suggestions.length
      ? `symptom-opt-${uid}-${activeIdx}`
      : undefined;

  const commitNavigation = useCallback(
    (rawQuery: string, chosenSuggestion: SearchItem | null) => {
      const result = resolveSymptomSubmit({
        query: rawQuery,
        activeSuggestion: chosenSuggestion,
        firstSuggestion: chosenSuggestion ? null : (suggestions[0] ?? null),
        pasteEnabled,
        storage: typeof window !== 'undefined' ? window.sessionStorage : null,
      });
      track('symptom_search', result.symptomId);
      setOpen(false);
      window.location.assign(result.href);
    },
    [suggestions, pasteEnabled],
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const active = activeIdx >= 0 && activeIdx < suggestions.length ? suggestions[activeIdx] : null;
    commitNavigation(query, active);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
    }
  };

  return (
    <div className="symptom-search">
      <form role="search" onSubmit={handleSubmit} className="symptom-search-form">
        <label htmlFor={inputId} className="symptom-search-label caps">
          What&apos;s broken?
        </label>
        <div className="symptom-search-combo">
          <div className="search-field" data-size="lg">
            <span className="search-field-prompt" aria-hidden="true">
              &gt;
            </span>
            <input
              id={inputId}
              name="q"
              type="search"
              role="combobox"
              aria-expanded={isListVisible}
              aria-controls={listboxId}
              aria-activedescendant={activeOptionId}
              aria-autocomplete="list"
              className="search-field-input"
              placeholder="Describe the symptom or paste an error"
              value={query}
              onFocus={() => {
                ensureIndexLoaded();
                setOpen(true);
              }}
              onChange={(e) => {
                ensureIndexLoaded();
                setQuery(e.target.value);
                setOpen(true);
                setActiveIdx(-1);
              }}
              onKeyDown={handleKeyDown}
            />
          </div>

          {isListVisible ? (
            <ul id={listboxId} role="listbox" aria-label="Symptom suggestions" className="symptom-search-list">
              {suggestions.map((item, idx) => {
                const selected = idx === activeIdx;
                return (
                  <li key={`${item.kind}:${item.id}`} role="presentation">
                    <a
                      id={`symptom-opt-${uid}-${idx}`}
                      href={item.href}
                      role="option"
                      aria-selected={selected}
                      className="symptom-search-option"
                      data-selected={selected ? 'true' : 'false'}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        commitNavigation(query, item);
                      }}
                    >
                      <span className="caps symptom-search-kind">{item.badge}</span>
                      <span className="symptom-search-title">{item.title}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </form>

      {quickChips.length > 0 ? (
        <div className="symptom-search-try">
          <span className="caps symptom-search-try-label">Try:</span>
          <div className="cluster">
            {quickChips.map((chip) => (
              <Chip key={chip.id} href={chip.href}>
                {chip.label}
              </Chip>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
