import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'prototype-mutation-setprototypeof',
  title: 'Object.setPrototypeOf alters prototype inheritance chain',
  question: 'Does mutating an object prototype using Object.setPrototypeOf immediately change inherited property access?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
const protoA = { source: 'protoA', valueA: 100 };
const protoB = { source: 'protoB', valueB: 200 };
const obj = Object.create(protoA);
/*@variant*/
window.__testResult = {
  source: obj.source,
  valueA: obj.valueA,
  valueB: obj.valueB,
  protoMatchesB: Object.getPrototypeOf(obj) === protoB
};
`
  },
  variants: {
    treatment: {
      label: 'Mutate prototype via Object.setPrototypeOf',
      js: 'Object.setPrototypeOf(obj, protoB);'
    },
    control: {
      label: 'Leave prototype unchanged (remains protoA)',
      js: '// No prototype mutation'
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'Object.setPrototypeOf(obj, protoB);'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __testResult: { source: string; valueA?: number; valueB?: number; protoMatchesB: boolean } }).__testResult;
    return {
      source: res.source,
      hasValueA: typeof res.valueA !== 'undefined',
      hasValueB: typeof res.valueB !== 'undefined',
      protoMatchesB: res.protoMatchesB
    };
  },
  expect: {
    'prototype-mutation-alters-properties': {
      treatment: {
        source: 'protoB',
        hasValueA: false,
        hasValueB: true,
        protoMatchesB: true
      },
      control: {
        source: 'protoA',
        hasValueA: true,
        hasValueB: false,
        protoMatchesB: false
      }
    }
  }
});
