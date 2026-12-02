import { describe, expect, it } from 'vitest';
import {
  BeliefCheckFileSchema,
  beliefSourceKey,
  emptyBeliefCheckFile,
} from '@/lib/myths/beliefs-schema';
import { sha256Hex, type MythFrontmatter } from '@/lib/myths/schema';
import { fetchBeliefByRef } from '@/lib/proof/beliefs/fetch-by-ref';
import { checkQuoteInNormalizedText, verifyBeliefQuotes } from '@/lib/proof/beliefs/verify';
import { normalizeSpecText } from '@/lib/proof/spec/normalize';
import { NIGHTLY_STEPS } from '../scripts/proof/nightly-steps';

function makeMyth(id: string): { frontmatter: MythFrontmatter } {
  const soQuote = 'Calling preventDefault stops the click event from bubbling up to parent elements.';
  const soNorm = normalizeSpecText(soQuote);
  const hnQuote = 'Always call preventDefault to stop event bubbling in DOM click handlers.';
  const hnNorm = normalizeSpecText(hnQuote);

  return {
    frontmatter: {
      id,
      myth_number: 1,
      piece_color: 'vermilion',
      title: 'Myth: event.preventDefault() stops propagation',
      belief: 'event.preventDefault() stops the event from propagating to parent elements',
      sources: [
        {
          url: 'https://stackoverflow.com/a/123456',
          site: 'Stack Overflow',
          via: 'stackexchange-api',
          apiRef: 'answer:123456',
          pageTitle: 'Difference between preventDefault and stopPropagation',
          quote: null,
          quoteSha256: sha256Hex(soNorm),
          quoteLength: soNorm.length,
          documentSha256: sha256Hex('doc-so'),
          verifiedAt: '2026-12-01T00:00:00Z',
          license: 'CC BY-SA 4.0',
        },
        {
          url: 'https://news.ycombinator.com/item?id=41234567',
          site: 'Hacker News',
          via: 'hn-algolia-api',
          apiRef: 'hn:41234567',
          pageTitle: 'DOM event handling pitfalls',
          quote: hnQuote,
          quoteSha256: sha256Hex(hnNorm),
          quoteLength: hnNorm.length,
          documentSha256: sha256Hex('doc-hn'),
          verifiedAt: '2026-12-01T00:00:00Z',
          license: null,
        },
      ],
      tests: [{ claimSlug: 'parent-still-receives-click', stance: 'refutes' }],
      concept_ids: ['dom-event-propagation'],
      proof_status: 'proven',
      published_at: '2026-12-01',
    },
  };
}

describe('checkQuoteInNormalizedText', () => {
  it('matches link-only Stack Exchange sources via sliding-window SHA-256 hash', () => {
    const secretQuote = 'Calling preventDefault stops the click event from bubbling up to parent elements.';
    const normQuote = normalizeSpecText(secretQuote);
    const doc = normalizeSpecText(
      `Here is a tip: ${secretQuote} That is why you only need one call.`
    );
    expect(
      checkQuoteInNormalizedText(doc, {
        quote: null,
        quoteSha256: sha256Hex(normQuote),
        quoteLength: normQuote.length,
      })
    ).toBe(true);
    expect(
      checkQuoteInNormalizedText(normalizeSpecText('Completely unrelated answer text.'), {
        quote: null,
        quoteSha256: sha256Hex(normQuote),
        quoteLength: normQuote.length,
      })
    ).toBe(false);
  });
});

describe('verifyBeliefQuotes', () => {
  it('records present, missing, and unreachable (preserving previous status when present)', async () => {
    const myth = makeMyth('prevent-default-propagation');
    const soKey = beliefSourceKey('prevent-default-propagation', 'answer:123456');
    const hnKey = beliefSourceKey('prevent-default-propagation', 'hn:41234567');

    // 1. Both present
    const first = await verifyBeliefQuotes([myth], emptyBeliefCheckFile(), {
      now: new Date('2026-12-07T02:17:00Z'),
      fetchByRef: async (src) => {
        if (src.apiRef === 'answer:123456') {
          return {
            ok: true,
            notFound: false,
            error: null,
            normalizedText: normalizeSpecText(
              'In JS: Calling preventDefault stops the click event from bubbling up to parent elements. Done.'
            ),
          };
        }
        return {
          ok: true,
          notFound: false,
          error: null,
          normalizedText: normalizeSpecText(
            'Always call preventDefault to stop event bubbling in DOM click handlers.'
          ),
        };
      },
    });
    expect(BeliefCheckFileSchema.parse(first).sources[soKey].status).toBe('present');
    expect(first.sources[hnKey].status).toBe('present');

    // 2. SO becomes missing, HN becomes unreachable -> HN preserves previous 'present' status
    const second = await verifyBeliefQuotes([myth], first, {
      now: new Date('2026-12-14T02:17:00Z'),
      fetchByRef: async (src) => {
        if (src.apiRef === 'answer:123456') {
          return {
            ok: true,
            notFound: false,
            error: null,
            normalizedText: normalizeSpecText('Edited answer: use stopPropagation instead.'),
          };
        }
        return {
          ok: false,
          notFound: false,
          error: 'HTTP 429',
          normalizedText: '',
        };
      },
    });
    expect(second.sources[soKey].status).toBe('missing');
    expect(second.sources[hnKey].status).toBe('present');
    expect(second.sources[hnKey].checkedAt).toBe('2026-12-07T02:17:00.000Z');

    // 3. Unreachable with no previous entry -> records 'unreachable'
    const third = await verifyBeliefQuotes([myth], emptyBeliefCheckFile(), {
      now: new Date('2026-12-14T02:17:00Z'),
      fetchByRef: async () => ({
        ok: false,
        notFound: false,
        error: 'Network timeout',
        normalizedText: '',
      }),
    });
    expect(third.sources[soKey].status).toBe('unreachable');
    expect(third.sources[hnKey].status).toBe('unreachable');
  });

  it('fetches Stack Exchange HTML with entities and normalizes cleanly', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          items: [
            {
              body: '<p>Calling <code>preventDefault()</code> doesn&#39;t stop bubbling.</p>',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );

    const res = await fetchBeliefByRef(
      {
        via: 'stackexchange-api',
        apiRef: 'answer:42',
        url: 'https://stackoverflow.com/a/42',
      },
      { fetchImpl: mockFetch, minIntervalMs: 0, retries: 0 }
    );
    expect(res.ok).toBe(true);
    expect(res.normalizedText).toBe("Calling preventDefault() doesn't stop bubbling.");
  });
});

describe('NIGHTLY_STEPS schedule for belief-quotes', () => {
  it('runs belief-quotes on Monday (day 1) and skips it on Tuesday (day 2)', () => {
    const step = NIGHTLY_STEPS.find((s) => s.name === 'belief-quotes');
    expect(step).toBeDefined();
    expect(step?.env).toBe('verifier');
    expect(step?.days).toEqual([1]);

    const monday = new Date('2026-12-07T02:17:00Z'); // Monday
    const tuesday = new Date('2026-12-08T02:17:00Z'); // Tuesday
    expect(monday.getUTCDay()).toBe(1);
    expect(tuesday.getUTCDay()).toBe(2);
    expect(step!.days!.includes(monday.getUTCDay())).toBe(true);
    expect(step!.days!.includes(tuesday.getUTCDay())).toBe(false);
  });
});
