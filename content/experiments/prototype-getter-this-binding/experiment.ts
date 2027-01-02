import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'prototype-getter-this-binding',
  title: 'Inherited getter binds this to receiver instance',
  question: 'Does accessing an inherited getter bind its this context to the receiver instance rather than the prototype object?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
const proto = {
  /*@variant*/
};
const instance = Object.create(proto);
instance.id = 'receiver-instance';
proto.id = 'proto-object';

const accessed = instance.whoAmI;
window.__result = {
  isReceiver: accessed === instance,
  isProto: accessed === proto,
  accessedId: accessed ? accessed.id : null,
};
`,
  },
  variants: {
    treatment: {
      label: 'Getter returns this',
      js: `get whoAmI() { return this; }`,
    },
    control: {
      label: 'Getter explicitly returns prototype',
      js: `get whoAmI() { return proto; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'this',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result: { isReceiver: boolean; isProto: boolean; accessedId: string | null } }).__result;
    return res;
  },
  expect: {
    'getter-binds-to-receiver': {
      treatment: {
        isReceiver: true,
        isProto: false,
        accessedId: 'receiver-instance',
      },
      control: {
        isReceiver: false,
        isProto: true,
        accessedId: 'proto-object',
      },
    },
  },
});
