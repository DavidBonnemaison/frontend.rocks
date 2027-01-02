import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'unbounded-recursion-range-error',
  title: 'Unbounded synchronous recursion produces a RangeError',
  question: 'Does exceeding the call stack limit via synchronous recursion throw an instance of RangeError?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">running</div>',
    js: `
window.__run = () => {
  /*@variant*/
};
`,
  },
  variants: {
    treatment: {
      label: 'Unbounded synchronous recursion',
      js: `
let depth = 0;
function recurse() {
  depth++;
  return recurse();
}
try {
  recurse();
  return { threw: false, errorType: 'none', reached: depth };
} catch (err) {
  return {
    threw: true,
    errorType: err instanceof RangeError || (err && err.name === 'InternalError') ? 'stack-overflow' : (err && err.name) || 'Unknown',
    reached: depth > 100
  };
}
`,
    },
    control: {
      label: 'Bounded recursion (safe base condition)',
      js: `
let depth = 0;
function recurse() {
  depth++;
  if (depth >= 10) return depth;
  return recurse();
}
try {
  recurse();
  return { threw: false, errorType: 'none', reached: depth > 100 };
} catch (err) {
  return {
    threw: true,
    errorType: err instanceof RangeError || (err && err.name === 'InternalError') ? 'stack-overflow' : (err && err.name) || 'Unknown',
    reached: depth > 100
  };
}
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'return recurse();',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __run: () => { threw: boolean; errorType: string; reached: boolean } }).__run;
    return run();
  },
  expect: {
    'stack-overflow-throws-range-error': {
      treatment: {
        threw: true,
        errorType: 'stack-overflow',
        reached: true,
      },
      control: {
        threw: false,
        errorType: 'none',
        reached: false,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
