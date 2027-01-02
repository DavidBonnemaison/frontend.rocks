import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'prototype-chain-nonexistent-property',
  title: 'Prototype Chain Traversal Returns undefined on Non-Existent Properties',
  question: 'Does accessing a property that exists nowhere in the prototype chain traverse to null and evaluate to undefined, while finding properties present higher up the chain?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
      const grandParent = { inheritedProp: 'foundOnGrandParent' };
      const parent = Object.create(grandParent);
      const instance = Object.create(parent);
      
      let proto = Object.getPrototypeOf(instance);
      let depth = 0;
      while (proto !== null) {
        depth++;
        proto = Object.getPrototypeOf(proto);
      }
      window.__depthToNull = depth;
      window.__instance = instance;
    `,
  },
  variants: {
    treatment: {
      label: 'Access non-existent property',
      js: `
        window.__result = {
          value: window.__instance.totallyNonExistentProp,
          depthToNull: window.__depthToNull,
          chainTerminatedAtNull: Object.getPrototypeOf(Object.prototype) === null
        };
      `,
    },
    control: {
      label: 'Access existing inherited property',
      js: `
        window.__result = {
          value: window.__instance.inheritedProp,
          depthToNull: window.__depthToNull,
          chainTerminatedAtNull: Object.getPrototypeOf(Object.prototype) === null
        };
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'totallyNonExistentProp',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result: { value: unknown; depthToNull: number; chainTerminatedAtNull: boolean } }).__result;
    return {
      isUndefined: res.value === undefined,
      exactValue: res.value === undefined ? 'undefined' : String(res.value),
      depthToNull: res.depthToNull,
      chainTerminatedAtNull: res.chainTerminatedAtNull,
    };
  },
  expect: {
    'resolves-to-undefined-at-terminal-null': {
      treatment: {
        isUndefined: true,
        exactValue: 'undefined',
        depthToNull: 3,
        chainTerminatedAtNull: true,
      },
      control: {
        isUndefined: false,
        exactValue: 'foundOnGrandParent',
        depthToNull: 3,
        chainTerminatedAtNull: true,
      },
    },
  },
});
