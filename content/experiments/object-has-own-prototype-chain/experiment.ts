import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'object-has-own-prototype-chain',
  title: 'Object.hasOwn distinguishes own properties from prototype properties',
  question: 'Does Object.hasOwn return false for inherited prototype properties and true only when defined directly on the instance?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
const proto = { k: 'from-proto' };
const instance = Object.create(proto);
/*@variant*/
window.__result = {
  inOperator: 'k' in instance,
  hasOwnInstance: Object.hasOwn(instance, 'k'),
  hasOwnProto: Object.hasOwn(proto, 'k')
};
`
  },
  variants: {
    treatment: {
      label: 'With own property shadowed on instance',
      js: `instance.k = 'from-instance';`
    },
    control: {
      label: 'Inherited only from prototype',
      js: `/* no own property on instance */`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: `instance.k = 'from-instance';`
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result: { inOperator: boolean; hasOwnInstance: boolean; hasOwnProto: boolean } }).__result;
    return {
      inOperator: res.inOperator,
      hasOwnInstance: res.hasOwnInstance,
      hasOwnProto: res.hasOwnProto
    };
  },
  expect: {
    'own-vs-inherited-detection': {
      treatment: {
        inOperator: true,
        hasOwnInstance: true,
        hasOwnProto: true
      },
      control: {
        inOperator: true,
        hasOwnInstance: false,
        hasOwnProto: true
      }
    }
  },
  viewport: { width: 640, height: 320 }
});
