import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'esm-destructured-binding-stale',
  title: 'ESM Destructured Import vs Live Binding',
  question: 'Does destructuring a primitive export into a local variable create a stale copy when the exporting module mutates it?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
// In-browser mock of ESM live bindings vs local assignment semantics
const modA = {
  _val: 0,
  get counter() { return this._val; },
  increment() { this._val++; }
};

/*@variant*/
`
  },
  variants: {
    treatment: {
      label: 'Destructure primitive export into local copy',
      js: `
let { counter } = modA;
modA.increment();
window.__result = {
  liveVal: modA.counter,
  localVal: counter
};
`
    },
    control: {
      label: 'Read directly from namespace (live reference)',
      js: `
let counter = modA.counter;
modA.increment();
counter = modA.counter;
window.__result = {
  liveVal: modA.counter,
  localVal: counter
};
`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'let { counter } = modA;'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result?: { liveVal: number; localVal: number } }).__result;
    return res || { liveVal: -1, localVal: -1 };
  },
  expect: {
    'destructured-copy-remains-stale': {
      treatment: { liveVal: 1, localVal: 0 },
      control: { liveVal: 1, localVal: 1 }
    }
  }
});
