import * as cheerio from 'cheerio';
import type { BeliefSource } from '@/lib/myths/schema';
import { DECORATIVE_SELECTORS, nodeToText } from '@/lib/proof/spec/html-text';
import { politeFetchText, type PoliteFetchOptions } from '@/lib/proof/spec/http';
import { normalizeSpecText } from '@/lib/proof/spec/normalize';

export interface FetchBeliefResult {
  ok: boolean;
  /** Normalized document text when ok === true, otherwise empty string. */
  normalizedText: string;
  /** True when the remote source explicitly returned 404 / deleted / empty item list. */
  notFound: boolean;
  error: string | null;
}

export interface FetchBeliefOptions extends PoliteFetchOptions {
  stackexchangeBase?: string;
  hnAlgoliaBase?: string;
  devtoBase?: string;
}

const DEFAULT_SE_BASE = 'https://api.stackexchange.com/2.3';
const DEFAULT_HN_BASE = 'https://hn.algolia.com/api/v1';
const DEFAULT_DEVTO_BASE = 'https://dev.to/api';

/** Strips HTML tags cleanly using the same block-aware extractor and normalizer as spec quotes. */
export function htmlToNormalizedText(html: string): string {
  const $ = cheerio.load(html);
  $(DECORATIVE_SELECTORS).remove();
  const body = $('body');
  const nodes = body.length > 0 ? body.contents().toArray() : $.root().contents().toArray();
  const raw = nodeToText(nodes);
  return normalizeSpecText(raw);
}

/**
 * Re-fetches a known belief source by its `apiRef` (never performs search or discovery)
 * and returns its normalized text.
 */
export async function fetchBeliefByRef(
  source: Pick<BeliefSource, 'via' | 'apiRef' | 'url'>,
  opts: FetchBeliefOptions = {}
): Promise<FetchBeliefResult> {
  const fetchOpts: PoliteFetchOptions = {
    ...opts,
    headers: {
      Accept: source.via === 'html' ? 'text/html' : 'application/json',
      ...opts.headers,
    },
  };

  if (source.via === 'stackexchange-api') {
    const base = (opts.stackexchangeBase ?? DEFAULT_SE_BASE).replace(/\/+$/, '');
    const answerMatch = /^answer:(\d+)$/.exec(source.apiRef);
    const questionMatch = /^question:(\d+)$/.exec(source.apiRef);
    if (!answerMatch && !questionMatch) {
      return {
        ok: false,
        normalizedText: '',
        notFound: false,
        error: `Invalid Stack Exchange apiRef "${source.apiRef}"`,
      };
    }
    const endpoint = answerMatch
      ? `${base}/answers/${answerMatch[1]}?site=stackoverflow&filter=withbody`
      : `${base}/questions/${questionMatch![1]}?site=stackoverflow&filter=withbody`;

    const res = await politeFetchText(endpoint, fetchOpts);
    if (!res.ok) {
      return {
        ok: false,
        normalizedText: '',
        notFound: res.status === 404,
        error: res.error ?? `HTTP ${res.status}`,
      };
    }
    try {
      const data = JSON.parse(res.body) as {
        items?: Array<{ body?: string }>;
        error_id?: number;
        error_message?: string;
      };
      if (data.error_id) {
        return {
          ok: false,
          normalizedText: '',
          notFound: false,
          error: data.error_message ?? `Stack Exchange API error ${data.error_id}`,
        };
      }
      const item = data.items?.[0];
      if (!item || typeof item.body !== 'string') {
        return { ok: true, normalizedText: '', notFound: true, error: null };
      }
      return {
        ok: true,
        normalizedText: htmlToNormalizedText(item.body),
        notFound: false,
        error: null,
      };
    } catch (err) {
      return {
        ok: false,
        normalizedText: '',
        notFound: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (source.via === 'hn-algolia-api') {
    const base = (opts.hnAlgoliaBase ?? DEFAULT_HN_BASE).replace(/\/+$/, '');
    const m = /^hn:(\d+)$/.exec(source.apiRef);
    if (!m) {
      return {
        ok: false,
        normalizedText: '',
        notFound: false,
        error: `Invalid HN Algolia apiRef "${source.apiRef}"`,
      };
    }
    const res = await politeFetchText(`${base}/items/${m[1]}`, fetchOpts);
    if (!res.ok) {
      return {
        ok: false,
        normalizedText: '',
        notFound: res.status === 404,
        error: res.error ?? `HTTP ${res.status}`,
      };
    }
    try {
      const data = JSON.parse(res.body) as { text?: string | null; title?: string | null };
      if (!data.text) {
        return { ok: true, normalizedText: '', notFound: true, error: null };
      }
      return {
        ok: true,
        normalizedText: htmlToNormalizedText(data.text),
        notFound: false,
        error: null,
      };
    } catch (err) {
      return {
        ok: false,
        normalizedText: '',
        notFound: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (source.via === 'devto-api') {
    const base = (opts.devtoBase ?? DEFAULT_DEVTO_BASE).replace(/\/+$/, '');
    const m = /^devto:(\d+)$/.exec(source.apiRef);
    if (!m) {
      return {
        ok: false,
        normalizedText: '',
        notFound: false,
        error: `Invalid Dev.to apiRef "${source.apiRef}"`,
      };
    }
    const res = await politeFetchText(`${base}/articles/${m[1]}`, fetchOpts);
    if (!res.ok) {
      return {
        ok: false,
        normalizedText: '',
        notFound: res.status === 404,
        error: res.error ?? `HTTP ${res.status}`,
      };
    }
    try {
      const data = JSON.parse(res.body) as { body_markdown?: string; body_html?: string };
      const text =
        typeof data.body_markdown === 'string' && data.body_markdown.length > 0
          ? normalizeSpecText(data.body_markdown)
          : typeof data.body_html === 'string'
            ? htmlToNormalizedText(data.body_html)
            : '';
      return {
        ok: true,
        normalizedText: text,
        notFound: text.length === 0,
        error: null,
      };
    } catch (err) {
      return {
        ok: false,
        normalizedText: '',
        notFound: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // source.via === 'html'
  const res = await politeFetchText(source.url, fetchOpts);
  if (!res.ok) {
    return {
      ok: false,
      normalizedText: '',
      notFound: res.status === 404 || res.status === 410,
      error: res.error ?? `HTTP ${res.status}`,
    };
  }
  return {
    ok: true,
    normalizedText: htmlToNormalizedText(res.body),
    notFound: false,
    error: null,
  };
}
