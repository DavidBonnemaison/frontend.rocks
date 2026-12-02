import { describe, expect, it } from 'vitest';
import type { Claim, ClaimStatus, PageProofStatus } from '@/lib/proof/claim-schema';
import type { CoverageLabel, CoverageMeta } from '@/lib/proof/coverage/cache';
import { checkPageCoverage } from '@/lib/proof/coverage/check-page';
import { overreachKey } from '@/lib/proof/coverage/keys';

const META: CoverageMeta = {
  schemaVersion: 1,
  epochs: {
    classifier: '1111111111111111',
    overreach: '2222222222222222',
  },
};

const FOREIGN_CLAIM: Claim = {
  id: 'fixture-concept/known-claim',
  type: 'observable',
  statement: 'An element with transform: translateZ(0) establishes a new stacking context.',
  proof: {
    kind: 'experiment',
    experimentId: 'fixture-exp',
    expectKeys: ['creates-context'],
  },
};

const LOCAL_CLAIM: Claim = {
  id: 'fixture-deep-dive/local-claim',
  type: 'observable',
  statement: 'The top layer renders above every stacking context in the document.',
  proof: {
    kind: 'experiment',
    experimentId: 'fixture-exp-2',
    expectKeys: ['top-layer-wins'],
  },
};

function makeOverreachLabel(text: string, claim: Claim): [string, CoverageLabel] {
  const key = overreachKey(META.epochs.overreach, text, [
    {
      id: claim.id,
      statement: claim.statement,
      engines: claim.scope?.engines ?? null,
      proofKind: claim.proof.kind,
      bcdKey: null,
    },
  ]);
  return [key, 'ok'];
}

describe('cross-page claim references (US-43.2)', () => {
  it('passes coverage when citing a proven foreign claim and records foreignClaimIds', () => {
    const sentence = 'An element with a transform starts a new stacking context.';
    const mdx = `---\nid: fixture-deep-dive\n---\n\n<C id="fixture-concept/known-claim">${sentence}</C>\n`;
    const claimsById = new Map<string, Claim>([[FOREIGN_CLAIM.id, FOREIGN_CLAIM]]);
    const labels = new Map<string, CoverageLabel>([makeOverreachLabel(sentence, FOREIGN_CLAIM)]);
    const pageProofStatuses = new Map<string, PageProofStatus>([['fixture-concept', 'proven']]);
    const claimStatuses: Record<string, ClaimStatus> = {
      'fixture-concept/known-claim': 'proven',
    };

    const res = checkPageCoverage({
      pageId: 'fixture-deep-dive',
      raw: mdx,
      claimsById,
      enforced: true,
      meta: META,
      labels,
      pageProofStatuses,
      claimStatuses,
    });

    expect(res.status).toBe('pass');
    expect(res.violations).toEqual([]);
    expect(res.foreignClaimIds).toEqual(['fixture-concept/known-claim']);
  });

  it('fails with coverage/unknown-claim when the foreign slug does not exist', () => {
    const mdx = `---\nid: fixture-deep-dive\n---\n\n<C id="fixture-concept/missing-slug">Some claim text.</C>\n`;
    const claimsById = new Map<string, Claim>([[FOREIGN_CLAIM.id, FOREIGN_CLAIM]]);
    const pageProofStatuses = new Map<string, PageProofStatus>([['fixture-concept', 'proven']]);
    const claimStatuses: Record<string, ClaimStatus> = {
      'fixture-concept/known-claim': 'proven',
    };

    const res = checkPageCoverage({
      pageId: 'fixture-deep-dive',
      raw: mdx,
      claimsById,
      enforced: true,
      meta: META,
      labels: new Map(),
      pageProofStatuses,
      claimStatuses,
    });

    expect(res.status).toBe('fail');
    expect(res.violations.some((v) => v.rule === 'coverage/unknown-claim')).toBe(true);
  });

  it('fails with coverage/foreign-claim-not-proven when the foreign claim is stale', () => {
    const sentence = 'An element with a transform starts a new stacking context.';
    const mdx = `---\nid: fixture-deep-dive\n---\n\n<C id="fixture-concept/known-claim">${sentence}</C>\n`;
    const claimsById = new Map<string, Claim>([[FOREIGN_CLAIM.id, FOREIGN_CLAIM]]);
    const labels = new Map<string, CoverageLabel>([makeOverreachLabel(sentence, FOREIGN_CLAIM)]);
    const pageProofStatuses = new Map<string, PageProofStatus>([['fixture-concept', 'proven']]);
    const claimStatuses: Record<string, ClaimStatus> = {
      'fixture-concept/known-claim': 'stale',
    };

    const res = checkPageCoverage({
      pageId: 'fixture-deep-dive',
      raw: mdx,
      claimsById,
      enforced: true,
      meta: META,
      labels,
      pageProofStatuses,
      claimStatuses,
    });

    expect(res.status).toBe('fail');
    expect(res.violations.some((v) => v.rule === 'coverage/foreign-claim-not-proven')).toBe(true);
    expect(res.foreignClaimIds).toEqual(['fixture-concept/known-claim']);
  });

  it('fails with coverage/foreign-claim-not-proven when the target page is unverified', () => {
    const sentence = 'An element with a transform starts a new stacking context.';
    const mdx = `---\nid: fixture-deep-dive\n---\n\n<C id="fixture-concept/known-claim">${sentence}</C>\n`;
    const claimsById = new Map<string, Claim>([[FOREIGN_CLAIM.id, FOREIGN_CLAIM]]);
    const labels = new Map<string, CoverageLabel>([makeOverreachLabel(sentence, FOREIGN_CLAIM)]);
    const pageProofStatuses = new Map<string, PageProofStatus>([['fixture-concept', 'unverified']]);
    const claimStatuses: Record<string, ClaimStatus> = {
      'fixture-concept/known-claim': 'proven',
    };

    const res = checkPageCoverage({
      pageId: 'fixture-deep-dive',
      raw: mdx,
      claimsById,
      enforced: true,
      meta: META,
      labels,
      pageProofStatuses,
      claimStatuses,
    });

    expect(res.status).toBe('fail');
    expect(res.violations.some((v) => v.rule === 'coverage/foreign-claim-not-proven')).toBe(true);
  });

  it('preserves identical coverage output for local claims without "/" (non-regression)', () => {
    const sentence = 'The top layer renders above every stacking context.';
    const mdx = `---\nid: fixture-deep-dive\n---\n\n<C id="local-claim">${sentence}</C>\n`;
    const claimsById = new Map<string, Claim>([[LOCAL_CLAIM.id, LOCAL_CLAIM]]);
    const labels = new Map<string, CoverageLabel>([makeOverreachLabel(sentence, LOCAL_CLAIM)]);

    const withoutStatuses = checkPageCoverage({
      pageId: 'fixture-deep-dive',
      raw: mdx,
      claimsById,
      enforced: true,
      meta: META,
      labels,
    });
    const withStatuses = checkPageCoverage({
      pageId: 'fixture-deep-dive',
      raw: mdx,
      claimsById,
      enforced: true,
      meta: META,
      labels,
      pageProofStatuses: new Map([['fixture-deep-dive', 'unverified']]),
      claimStatuses: { 'fixture-deep-dive/local-claim': 'pending' },
    });

    expect(withStatuses).toEqual(withoutStatuses);
    expect(withStatuses.status).toBe('pass');
    expect(withStatuses.foreignClaimIds).toEqual([]);
  });
});
