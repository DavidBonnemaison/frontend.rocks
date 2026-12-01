import { describe, expect, it } from 'vitest';
import {
  FR_PASTE_STORAGE_KEY,
  filterSymptomSuggestions,
  resolveSymptomSubmit,
} from '@/components/home/SymptomSearch';
import { buildSearchIndex } from '@/lib/search-index';

describe('SymptomSearch logic', () => {
  const index = buildSearchIndex();

  it('proposes z-index-ignored first when searching for "z-index"', () => {
    const suggestions = filterSymptomSuggestions(index, 'z-index');
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(5);
    expect(suggestions[0]?.kind).toBe('symptom');
    expect(suggestions[0]?.id).toBe('z-index-ignored');
  });

  it('redirects long text (>120 chars) to /debug/#paste and writes sessionStorage[fr-paste] when enabled', () => {
    const store = new Map<string, string>();
    const longError = 'TypeError: Cannot read properties of undefined '.repeat(5);
    expect(longError.length).toBeGreaterThan(120);

    const res = resolveSymptomSubmit({
      query: longError,
      activeSuggestion: null,
      firstSuggestion: null,
      pasteEnabled: true,
      storage: { setItem: (k, v) => store.set(k, v) },
    });

    expect(res.isPaste).toBe(true);
    expect(res.href).toBe('/debug/#paste');
    expect(store.get(FR_PASTE_STORAGE_KEY)).toBe(longError);
  });

  it('does not trigger fr-paste when pasteEnabled is false', () => {
    const store = new Map<string, string>();
    const longError = 'Error line 1\nError line 2';

    const res = resolveSymptomSubmit({
      query: longError,
      activeSuggestion: null,
      firstSuggestion: null,
      pasteEnabled: false,
      storage: { setItem: (k, v) => store.set(k, v) },
    });

    expect(res.isPaste).toBe(false);
    expect(res.href).toBe(`/symptoms/?q=${encodeURIComponent(longError)}`);
    expect(store.size).toBe(0);
  });
});
