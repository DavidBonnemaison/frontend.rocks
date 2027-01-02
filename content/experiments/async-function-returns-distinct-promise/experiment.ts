import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'async-function-returns-distinct-promise',
  title: 'Async functions always wrap return values in a new Promise',
  question: 'Does returning an existing Promise from an async function return a new distinct Promise reference rather than the original reference?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">running</div>',
    js: `
      const originalPromise = Promise.resolve('test-value');
      async function returnViaAsync() {
        return originalPromise;
      }
      function returnViaPromiseResolve() {
        return Promise.resolve(originalPromise);
      }
      window.__testResult = {
        asyncIsSame: returnViaAsync() === originalPromise,
        resolveIsSame: returnViaPromiseResolve() === originalPromise,
      };
    `,
  },
  variants: {
    treatment: {
      label: 'Async function wrapper',
      js: `window.__testedIsSame = window.__testResult.asyncIsSame;`,
    },
    control: {
      label: 'Promise.resolve wrapper',
      js: `window.__testedIsSame = window.__testResult.resolveIsSame;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__testedIsSame = window.__testResult.asyncIsSame;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const isSame = (ctx.win as unknown as { __testedIsSame?: boolean }).__testedIsSame;
    return {
      isSameReference: typeof isSame === 'boolean' ? isSame : null,
    };
  },
  expect: {
    'promise-reference-identity': {
      treatment: { isSameReference: false },
      control: { isSameReference: true },
    },
  },
});
