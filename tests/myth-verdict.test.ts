import { describe, expect, it } from 'vitest';
import {
  computeMythVerdict,
  computeVerdict,
  engineVerdict,
  verdictLabel,
} from '@/lib/myths/verdict';
import type { ClaimsFile } from '@/lib/proof/claim-schema';
import { emptyProofResults } from '@/lib/proof/results-schema';

describe('engineVerdict', () => {
  it('returns false when any refutes test passes', () => {
    expect(engineVerdict([{ stance: 'refutes', status: 'pass' }])).toBe('false');
    expect(
      engineVerdict([
        { stance: 'confirms', status: 'pass' },
        { stance: 'refutes', status: 'pass' },
      ])
    ).toBe('false');
  });

  it('returns true when all confirms tests pass and no refutes test passes', () => {
    expect(engineVerdict([{ stance: 'confirms', status: 'pass' }])).toBe('true');
    expect(
      engineVerdict([
        { stance: 'refutes', status: 'fail' },
        { stance: 'confirms', status: 'pass' },
      ])
    ).toBe('true');
  });

  it('returns undetermined when a single refutes test fails everywhere (does not prove belief true)', () => {
    expect(engineVerdict([{ stance: 'refutes', status: 'fail' }])).toBe('undetermined');
  });

  it('returns undetermined when any test has status error', () => {
    expect(
      engineVerdict([
        { stance: 'refutes', status: 'pass' },
        { stance: 'confirms', status: 'error' },
      ])
    ).toBe('undetermined');
    expect(engineVerdict([{ stance: 'confirms', status: 'error' }])).toBe('undetermined');
  });

  it('returns undetermined for empty test list', () => {
    expect(engineVerdict([])).toBe('undetermined');
  });
});

describe('computeVerdict', () => {
  it('returns false when all 3 engines refute', () => {
    expect(
      computeVerdict({ chromium: 'false', firefox: 'false', webkit: 'false' })
    ).toBe('false');
  });

  it('returns true when all 3 engines confirm', () => {
    expect(
      computeVerdict({ chromium: 'true', firefox: 'true', webkit: 'true' })
    ).toBe('true');
  });

  it('returns engine-dependent when 2 of 3 engines refute and 1 confirms', () => {
    expect(
      computeVerdict({ chromium: 'false', firefox: 'false', webkit: 'true' })
    ).toBe('engine-dependent');
  });

  it('returns undetermined when any engine is undetermined', () => {
    expect(
      computeVerdict({ chromium: 'false', firefox: 'false', webkit: 'undetermined' })
    ).toBe('undetermined');
  });

  it('maps verdicts to display labels', () => {
    expect(verdictLabel('false')).toBe('Myth');
    expect(verdictLabel('true')).toBe('Holds up');
    expect(verdictLabel('engine-dependent')).toBe('Depends on the engine');
    expect(verdictLabel('undetermined')).toBe('Undetermined');
  });
});

describe('computeMythVerdict', () => {
  const claimsFile: ClaimsFile = {
    pageId: 'sample-myth',
    claims: [
      {
        id: 'sample-myth/refutes-claim',
        type: 'observable',
        statement: 'Calling preventDefault does not stop event propagation to parent elements.',
        proof: {
          kind: 'experiment',
          experimentId: 'exp-prevent-default',
          expectKeys: ['parent-receives-click'],
        },
      },
    ],
  };

  it('reads experiment case results across all 3 engines and treats vacuous as undetermined', () => {
    const results = emptyProofResults();
    results.experiments['exp-prevent-default'] = {
      'parent-receives-click': {
        chromium: { status: 'pass', observed: { treatment: true, control: true }, presented: null, error: null },
        firefox: { status: 'pass', observed: { treatment: true, control: true }, presented: null, error: null },
        webkit: { status: 'vacuous', observed: { treatment: true, control: true }, presented: null, error: null },
      },
    };

    const computed = computeMythVerdict(
      [{ claimSlug: 'refutes-claim', stance: 'refutes' }],
      claimsFile,
      results
    );
    expect(computed.byEngine).toEqual({
      chromium: 'false',
      firefox: 'false',
      webkit: 'undetermined',
    });
    expect(computed.verdict).toBe('undetermined');
  });
});
