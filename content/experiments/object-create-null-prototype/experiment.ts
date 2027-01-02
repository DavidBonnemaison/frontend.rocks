import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'object-create-null-prototype',
  title: 'Object.create(null) lacks Object.prototype',
  question: 'Do objects created with Object.create(null) lack prototype methods like toString and hasOwnProperty?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
      /*@variant*/
    `,
  },
  variants: {
    treatment: {
      label: 'Object.create(null)',
      js: `
        const obj = Object.create(null);
        window.__result = {
          hasProto: Object.getPrototypeOf(obj) === null,
          hasToString: 'toString' in obj,
          hasOwnPropMethod: 'hasOwnProperty' in obj,
        };
      `,
    },
    control: {
      label: 'Object literal {}',
      js: `
        const obj = {};
        window.__result = {
          hasProto: Object.getPrototypeOf(obj) === null,
          hasToString: 'toString' in obj,
          hasOwnPropMethod: 'hasOwnProperty' in obj,
        };
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'Object.create(null)',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result: { hasProto: boolean; hasToString: boolean; hasOwnPropMethod: boolean } }).__result;
    return res;
  },
  expect: {
    'lacks-prototype-methods': {
      treatment: {
        hasProto: true,
        hasToString: false,
        hasOwnPropMethod: false,
      },
      control: {
        hasProto: false,
        hasToString: true,
        hasOwnPropMethod: true,
      },
    },
  },
});
