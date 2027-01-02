import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'prototype-mutation-live-lookup',
  title: 'Prototype mutations are immediately observed by existing instances',
  question: 'Does mutating a shared prototype dynamically make the new property accessible to an already-created instance?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
      const proto = { base: 'init' };
      const instance = Object.create(proto);
      /*@variant*/
      window.__result = {
        beforeLookup: instance.extra,
        hasExtra: 'extra' in instance,
        lookupVal: instance.extra ?? 'undefined',
      };
    `,
  },
  variants: {
    treatment: {
      label: 'Mutate prototype by attaching extra property',
      js: `proto.extra = 'dynamicValue';`,
    },
    control: {
      label: 'Do not mutate prototype',
      js: `/* no-op */`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `proto.extra = 'dynamicValue';`,
  },
  observe: (ctx) => {
    const res = (ctx.win as unknown as { __result?: { beforeLookup: unknown; hasExtra: boolean; lookupVal: string } }).__result;
    return {
      hasExtra: res ? res.hasExtra : false,
      lookupVal: res ? res.lookupVal : 'missing',
    };
  },
  expect: {
    'proto-mutation-visible': {
      treatment: {
        hasExtra: true,
        lookupVal: 'dynamicValue',
      },
      control: {
        hasExtra: false,
        lookupVal: 'undefined',
      },
    },
  },
});
