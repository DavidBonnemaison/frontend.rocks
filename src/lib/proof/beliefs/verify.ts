import type { LoadedMyth } from '@/lib/content-loader';
import {
  beliefSourceKey,
  type BeliefCheckEntry,
  type BeliefCheckFile,
} from '@/lib/myths/beliefs-schema';
import { sha256Hex, type BeliefSource } from '@/lib/myths/schema';
import { normalizeSpecText } from '@/lib/proof/spec/normalize';
import { fetchBeliefByRef, type FetchBeliefOptions, type FetchBeliefResult } from './fetch-by-ref';

/**
 * Checks whether a belief quote is still present in the normalized document text.
 * - When `source.quote` is present: verbatim substring match after spec normalization.
 * - When `source.quote` is null (Stack Exchange CC BY-SA link-only): sliding window
 *   of `source.quoteLength` characters checked against `source.quoteSha256`.
 */
export function checkQuoteInNormalizedText(
  normalizedDoc: string,
  source: Pick<BeliefSource, 'quote' | 'quoteSha256' | 'quoteLength'>
): boolean {
  if (!normalizedDoc) return false;

  if (source.quote !== null) {
    const normalizedQuote = normalizeSpecText(source.quote);
    if (normalizedQuote.length === 0) return false;
    return normalizedDoc.includes(normalizedQuote);
  }

  const len = source.quoteLength;
  if (len <= 0 || normalizedDoc.length < len) return false;
  for (let i = 0; i <= normalizedDoc.length - len; i++) {
    const slice = normalizedDoc.slice(i, i + len);
    if (sha256Hex(slice) === source.quoteSha256) {
      return true;
    }
  }
  return false;
}

export interface VerifyBeliefQuotesOptions {
  now?: Date;
  fetchByRef?: (
    source: Pick<BeliefSource, 'via' | 'apiRef' | 'url'>
  ) => Promise<FetchBeliefResult>;
  fetchOptions?: FetchBeliefOptions;
}

/**
 * Re-verifies every source of every `proven` myth.
 * On API/network error (`!res.ok && !res.notFound`), preserves the previous status if one
 * existed, otherwise records `unreachable`.
 */
export async function verifyBeliefQuotes(
  myths: ReadonlyArray<Pick<LoadedMyth, 'frontmatter'>>,
  previous: BeliefCheckFile,
  opts: VerifyBeliefQuotesOptions = {}
): Promise<BeliefCheckFile> {
  const nowIso = (opts.now ?? new Date()).toISOString();
  const fetcher =
    opts.fetchByRef ?? ((src) => fetchBeliefByRef(src, opts.fetchOptions));

  const nextSources: Record<string, BeliefCheckEntry> = {};

  for (const myth of myths) {
    if (myth.frontmatter.proof_status !== 'proven') continue;

    for (const src of myth.frontmatter.sources) {
      const key = beliefSourceKey(myth.frontmatter.id, src.apiRef);
      const prev = previous.sources[key];

      const res = await fetcher(src);
      if (!res.ok) {
        if (res.notFound) {
          nextSources[key] = { status: 'missing', checkedAt: nowIso };
        } else if (prev) {
          nextSources[key] = { status: prev.status, checkedAt: prev.checkedAt };
        } else {
          nextSources[key] = { status: 'unreachable', checkedAt: nowIso };
        }
        continue;
      }

      if (res.notFound) {
        nextSources[key] = { status: 'missing', checkedAt: nowIso };
        continue;
      }

      const found = checkQuoteInNormalizedText(res.normalizedText, src);
      nextSources[key] = {
        status: found ? 'present' : 'missing',
        checkedAt: nowIso,
      };
    }
  }

  return {
    schemaVersion: 1,
    checkedAt: nowIso,
    sources: nextSources,
  };
}
