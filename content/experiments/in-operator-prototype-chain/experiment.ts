import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'in-operator-prototype-chain',
  title: 'in Operator Checks Prototype Chain',
  question: 'Does the in operator return true for inherited prototype properties where Object.hasOwn returns false?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
      const proto = { x: 42 };
      /*@variant*/
      window.__testObj = obj;
    `,
  },
  variants: {
    treatment: {
      label: 'Inheriting from proto with property x',
      js: 'const obj = Object.create(proto);',
    },
    control: {
      label: 'Plain object with null prototype and no x',
      js: 'const obj = Object.create(null);',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'proto',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const obj = (ctx.win as unknown as { __testObj: Record<string, unknown> }).__testObj;
    const inOperator = 'x' in obj;
    const hasOwn = Object.prototype.hasOwnProperty.call(obj, 'x');
    return {
      inOperator,
      hasOwn,
    };
  },
  expect: {
    'inherited-property-detection': {
      treatment: {
        inOperator: true,
        hasOwn: false,
      },
      control: {
        inOperator: false,
        hasOwn: false,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
