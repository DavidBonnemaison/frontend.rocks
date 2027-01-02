import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'for-in-inherited-enumerable-properties',
  title: 'for...in iterates over enumerable inherited properties',
  question: 'Does a for...in loop traverse prototype-chain enumerable properties as well as own enumerable properties?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
const proto = { inheritedProp: 'from-proto' };
/*@variant*/
const keys = [];
for (const key in child) {
  keys.push(key);
}
window.__keys = keys;
`,
  },
  variants: {
    treatment: {
      label: 'Child inherits from proto (Object.create(proto))',
      js: `
const child = Object.create(proto);
child.ownProp = 'from-own';
`,
    },
    control: {
      label: 'Child has null prototype (Object.create(null))',
      js: `
const child = Object.create(null);
child.ownProp = 'from-own';
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'Object.create(proto)',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const keys = (ctx.win as unknown as { __keys?: string[] }).__keys || [];
    return {
      keys: keys.slice().sort(),
      includesInherited: keys.includes('inheritedProp'),
    };
  },
  expect: {
    'iterates-inherited-properties': {
      treatment: {
        keys: ['inheritedProp', 'ownProp'],
        includesInherited: true,
      },
      control: {
        keys: ['ownProp'],
        includesInherited: false,
      },
    },
  },
  viewport: { width: 640, height: 360 },
});
