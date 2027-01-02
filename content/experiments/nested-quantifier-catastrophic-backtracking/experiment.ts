import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'nested-quantifier-catastrophic-backtracking',
  title: 'Catastrophic Backtracking with Nested Quantifiers',
  question: 'Does testing a non-matching terminal string against /^(a+)+$/ trigger exponential backtracking compared to /^a+$/?',
  kind: 'fixture',
  fixture: {
    html: `<div id="output"></div>`,
    js: `
      window.__runBenchmark = () => {
        /*@variant*/
      };
    `,
  },
  variants: {
    treatment: {
      label: 'Nested quantifiers /^(a+)+$/',
      js: `
        const regex = /^(a+)+$/;
        const lengths = [18, 20, 22];
        const results = lengths.map(len => {
          const str = 'a'.repeat(len) + 'b';
          const start = window.performance.now();
          const matched = regex.test(str);
          const duration = window.performance.now() - start;
          return { len, matched, duration };
        });
        return results;
      `,
    },
    control: {
      label: 'Single quantifier /^a+$/',
      js: `
        const regex = /^a+$/;
        const lengths = [18, 20, 22];
        const results = lengths.map(len => {
          const str = 'a'.repeat(len) + 'b';
          const start = window.performance.now();
          const matched = regex.test(str);
          const duration = window.performance.now() - start;
          return { len, matched, duration };
        });
        return results;
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '(a+)+',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const fn = (ctx.win as unknown as { __runBenchmark: () => Array<{ len: number; matched: boolean; duration: number }> }).__runBenchmark;
    const data = fn();
    const matchedAllFalse = data.every(item => item.matched === false);
    const t18 = data[0].duration;
    const t22 = data[2].duration;
    const hasBacktrackingLag = t22 > 3.0 && t22 > t18 * 4.0;
    return {
      matchedAllFalse,
      hasBacktrackingLag,
    };
  },
  expect: {
    'catastrophic-backtracking-observed': {
      treatment: {
        matchedAllFalse: true,
        hasBacktrackingLag: true,
      },
      control: {
        matchedAllFalse: true,
        hasBacktrackingLag: false,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
