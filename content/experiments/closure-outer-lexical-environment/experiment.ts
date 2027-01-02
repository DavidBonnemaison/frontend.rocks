import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'closure-outer-lexical-environment',
  title: 'Closure Retains Outer Lexical Environment Post Call-Stack Pop',
  question: 'Does an inner function retain access to outer local variables after the outer function has returned and popped off the call stack?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output">pending</div>',
    js: `
function createCounter() {
  let outerCount = 100;
  /*@variant*/
}
const fn = createCounter();
window.__result = fn ? fn() : null;
`,
  },
  variants: {
    treatment: {
      label: 'Inner function captures outer variable in closure',
      js: 'return function increment() { outerCount += 42; return outerCount; };',
    },
    control: {
      label: 'Inner function does not capture outer variable (returns independent local value)',
      js: 'return function isolated() { let count = 0; count += 42; return count; };',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'outerCount += 42; return outerCount;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const result = (ctx.win as unknown as { __result: number | null }).__result;
    return { capturedValue: result };
  },
  expect: {
    'outer-environment-retained': {
      treatment: { capturedValue: 142 },
      control: { capturedValue: 42 },
    },
  },
  viewport: { width: 640, height: 320 },
});
