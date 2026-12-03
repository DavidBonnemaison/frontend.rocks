export interface NightlyStep {
  name: string;
  script: string;
  env: 'content' | 'verifier';
  days?: number[];
  optional?: boolean;
}

export const NIGHTLY_STEPS: NightlyStep[] = [
  {
    name: 'belief-quotes',
    script: 'scripts/proof/verify-belief-quotes.ts',
    env: 'verifier',
    days: [1],
  },
  {
    name: 'crowd-matrix',
    script: 'scripts/proof/fetch-crowd-matrix.ts',
    env: 'verifier',
  },
  {
    name: 'crowd-disagreement-recheck',
    script: 'scripts/proof/recheck-crowd-disagreements.ts',
    env: 'content',
  },
];
