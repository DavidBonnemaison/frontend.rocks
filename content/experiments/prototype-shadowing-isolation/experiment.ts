import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'prototype-shadowing-isolation',
  title: 'Prototype Shadowing and Prototype Immutability',
  question: 'Does defining an own property on an object shadow the prototype property on that instance without modifying the prototype or sibling instances?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
      const proto = { x: 10 };
      const childA = Object.create(proto);
      const childB = Object.create(proto);
      /*@variant*/
      window.__inspect = () => ({
        protoX: proto.x,
        childAX: childA.x,
        childBX: childB.x,
        childAHasOwn: Object.prototype.hasOwnProperty.call(childA, 'x'),
        childBHasOwn: Object.prototype.hasOwnProperty.call(childB, 'x'),
      });
    `,
  },
  params: {
    shadowVal: {
      kind: 'range',
      label: 'Shadowed value',
      min: 20,
      max: 100,
      step: 10,
      default: 42,
    },
  },
  variants: {
    treatment: {
      label: 'Own property defined on childA',
      js: `
        const val = (window.__params && window.__params.shadowVal) ?? 42;
        childA.x = val;
      `,
    },
    control: {
      label: 'No own property defined',
      js: `
        // do nothing
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'childA.x = val;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const inspect = (ctx.win as unknown as { __inspect: () => Record<string, string | number | boolean | null> }).__inspect;
    return inspect ? inspect() : null;
  },
  expect: {
    'shadows-without-mutating-proto': {
      params: { shadowVal: 42 },
      treatment: {
        protoX: 10,
        childAX: 42,
        childBX: 10,
        childAHasOwn: true,
        childBHasOwn: false,
      },
      control: {
        protoX: 10,
        childAX: 10,
        childBX: 10,
        childAHasOwn: false,
        childBHasOwn: false,
      },
    },
  },
  viewport: { width: 640, height: 360 },
});
