import { describe, expect, it } from 'vitest';
import { MythFrontmatterSchema, sha256Hex, type MythFrontmatter } from '@/lib/myths/schema';
import { normalizeSpecText } from '@/lib/proof/spec/normalize';

function makeValidFrontmatter(): MythFrontmatter {
  const soQuote = 'Calling preventDefault stops the click event from bubbling up to parent elements.';
  const soNorm = normalizeSpecText(soQuote);
  const hnQuote = 'Always call preventDefault to stop event bubbling in DOM click handlers.';
  const hnNorm = normalizeSpecText(hnQuote);

  return {
    id: 'prevent-default-propagation',
    myth_number: 1,
    piece_color: 'vermilion' as const,
    title: 'Myth: event.preventDefault() stops propagation',
    belief: 'event.preventDefault() stops the event from propagating to parent elements',
    sources: [
      {
        url: 'https://stackoverflow.com/a/123456',
        site: 'Stack Overflow',
        via: 'stackexchange-api' as const,
        apiRef: 'answer:123456',
        pageTitle: 'Difference between preventDefault and stopPropagation',
        quote: null,
        quoteSha256: sha256Hex(soNorm),
        quoteLength: soNorm.length,
        documentSha256: sha256Hex('full stack overflow answer body'),
        verifiedAt: '2026-12-01T00:00:00Z',
        license: 'CC BY-SA 4.0',
      },
      {
        url: 'https://news.ycombinator.com/item?id=41234567',
        site: 'Hacker News',
        via: 'hn-algolia-api' as const,
        apiRef: 'hn:41234567',
        pageTitle: 'DOM event handling pitfalls',
        quote: hnQuote,
        quoteSha256: sha256Hex(hnNorm),
        quoteLength: hnNorm.length,
        documentSha256: sha256Hex('full hn comment text'),
        verifiedAt: '2026-12-01T00:00:00Z',
        license: null,
      },
    ],
    tests: [{ claimSlug: 'parent-still-receives-click', stance: 'refutes' as const }],
    concept_ids: ['dom-event-propagation'],
    proof_status: 'proven' as const,
    published_at: '2026-12-01',
  };
}

describe('MythFrontmatterSchema', () => {
  it('accepts a valid myth with 2 distinct hostnames and link-only Stack Exchange source', () => {
    const res = MythFrontmatterSchema.safeParse(makeValidFrontmatter());
    expect(res.success).toBe(true);
  });

  it('rejects a myth whose 2 sources share the same hostname', () => {
    const fm = makeValidFrontmatter();
    const quote2 = 'Using preventDefault stops parent click listeners from firing.';
    const norm2 = normalizeSpecText(quote2);
    fm.sources = [
      fm.sources[1],
      {
        ...fm.sources[1],
        url: 'https://news.ycombinator.com/item?id=99999999',
        apiRef: 'hn:99999999',
        quote: quote2,
        quoteSha256: sha256Hex(norm2),
        quoteLength: norm2.length,
      },
    ];
    const res = MythFrontmatterSchema.safeParse(fm);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues.some((i) => i.message.includes('2 distinct hostnames'))).toBe(true);
    }
  });

  it('rejects a Stack Exchange source that includes a non-null quote', () => {
    const fm = makeValidFrontmatter();
    const q = 'Calling preventDefault stops the click event from bubbling up to parent elements.';
    fm.sources[0] = {
      ...fm.sources[0],
      quote: q,
    };
    const res = MythFrontmatterSchema.safeParse(fm);
    expect(res.success).toBe(false);
  });

  it('rejects a non-Stack-Exchange source with mismatched quoteSha256', () => {
    const fm = makeValidFrontmatter();
    fm.sources[1] = {
      ...fm.sources[1],
      quoteSha256: '0'.repeat(64),
    };
    const res = MythFrontmatterSchema.safeParse(fm);
    expect(res.success).toBe(false);
  });

  it('rejects a verdict field in frontmatter (strict schema)', () => {
    const fm = { ...makeValidFrontmatter(), verdict: 'false' };
    const res = MythFrontmatterSchema.safeParse(fm);
    expect(res.success).toBe(false);
  });
});
