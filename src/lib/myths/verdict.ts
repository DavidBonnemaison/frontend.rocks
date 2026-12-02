import type { ClaimsFile, EngineId } from '@/lib/proof/claim-schema';
import type { ProofResults } from '@/lib/proof/results-schema';

export type EngineVerdict = 'false' | 'true' | 'undetermined';
export type MythVerdict = 'false' | 'true' | 'engine-dependent' | 'undetermined';

export interface MythTestObservation {
  stance: 'refutes' | 'confirms';
  status: 'pass' | 'fail' | 'error';
}

const ALL_ENGINES: readonly EngineId[] = ['chromium', 'firefox', 'webkit'];

/**
 * Computes the verdict for a single browser engine from test observations.
 * A refutes test that fails does not confirm the belief (remains undetermined).
 * Any error (including vacuous or missing) makes the engine undetermined.
 */
export function engineVerdict(tests: MythTestObservation[]): EngineVerdict {
  if (tests.length === 0) return 'undetermined';
  if (tests.some((t) => t.status === 'error')) return 'undetermined';
  if (tests.some((t) => t.stance === 'refutes' && t.status === 'pass')) return 'false';
  const confirms = tests.filter((t) => t.stance === 'confirms');
  if (confirms.length > 0 && confirms.every((t) => t.status === 'pass')) return 'true';
  return 'undetermined';
}

export function computeVerdict(
  byEngine: Record<'chromium' | 'firefox' | 'webkit', EngineVerdict>
): MythVerdict {
  const v = Object.values(byEngine);
  if (v.includes('undetermined')) return 'undetermined';
  if (v.every((x) => x === 'false')) return 'false';
  if (v.every((x) => x === 'true')) return 'true';
  return 'engine-dependent';
}

export interface ComputedMythVerdict {
  verdict: MythVerdict;
  byEngine: Record<EngineId, EngineVerdict>;
}

/**
 * Computes per-engine and aggregate verdicts directly from experiment case results
 * in `results.experiments`, regardless of claim scope.
 * Any `error`, `vacuous`, or missing case renders the engine `undetermined`.
 */
export function computeMythVerdict(
  tests: ReadonlyArray<{ claimSlug: string; stance: 'refutes' | 'confirms' }>,
  claimsFile: ClaimsFile | null,
  results: ProofResults
): ComputedMythVerdict {
  const byEngine: Record<EngineId, EngineVerdict> = {
    chromium: 'undetermined',
    firefox: 'undetermined',
    webkit: 'undetermined',
  };

  if (!claimsFile || tests.length === 0) {
    return { verdict: 'undetermined', byEngine };
  }

  const claimsBySlug = new Map(
    claimsFile.claims.map((c) => {
      const slash = c.id.indexOf('/');
      const slug = slash >= 0 ? c.id.slice(slash + 1) : c.id;
      return [slug, c] as const;
    })
  );

  for (const engine of ALL_ENGINES) {
    const observations: MythTestObservation[] = [];

    for (const test of tests) {
      const claim = claimsBySlug.get(test.claimSlug);
      if (!claim || claim.proof.kind !== 'experiment') {
        observations.push({ stance: test.stance, status: 'error' });
        continue;
      }

      const expCases = results.experiments[claim.proof.experimentId];
      if (!expCases) {
        observations.push({ stance: test.stance, status: 'error' });
        continue;
      }

      let combinedStatus: 'pass' | 'fail' | 'error' = 'pass';
      for (const expectKey of claim.proof.expectKeys) {
        const engineCase = expCases[expectKey]?.[engine];
        if (!engineCase || engineCase.status === 'error' || engineCase.status === 'vacuous') {
          combinedStatus = 'error';
          break;
        }
        if (engineCase.status === 'fail') {
          combinedStatus = 'fail';
        }
      }
      observations.push({ stance: test.stance, status: combinedStatus });
    }

    byEngine[engine] = engineVerdict(observations);
  }

  return { verdict: computeVerdict(byEngine), byEngine };
}

export function verdictLabel(verdict: MythVerdict): string {
  switch (verdict) {
    case 'false':
      return 'Myth';
    case 'true':
      return 'Holds up';
    case 'engine-dependent':
      return 'Depends on the engine';
    case 'undetermined':
      return 'Undetermined';
  }
}

export function engineVerdictLabel(verdict: EngineVerdict): string {
  switch (verdict) {
    case 'false':
      return 'Myth';
    case 'true':
      return 'Holds up';
    case 'undetermined':
      return 'Undetermined';
  }
}
