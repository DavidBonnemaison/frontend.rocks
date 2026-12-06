import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'runtime-validation-proto-own-property',
  title: 'Boundary key filter blocks JSON.parse __proto__ prototype pollution',
  question:
    'Does JSON.parse create an own __proto__ property that pollutes Object.prototype during recursive merge unless boundary validation blocks it?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    js: `
window.__run = () => {
  const payload = JSON.parse('{"__proto__":{"admin":true}}');
  const hasOwnProtoKey = Object.prototype.hasOwnProperty.call(payload, '__proto__');
  const target = {};
  let rejected = false;
  try {
    window.__applyPayload(target, payload);
  } catch (_err) {
    rejected = true;
  }
  const cleanProbe = {};
  const pollutedPrototype = cleanProbe.admin === true;
  if (Object.prototype.hasOwnProperty.call(Object.prototype, 'admin')) {
    delete Object.prototype.admin;
  }
  document.getElementById('out').textContent = pollutedPrototype ? 'polluted' : 'safe';
  return {
    hasOwnProtoKey,
    rejected,
    pollutedPrototype,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Boundary check rejects __proto__ before recursive merge',
      js: `
function mergeSafe(dst, src) {
  for (const key of Object.keys(src)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') { throw new Error('Blocked unsafe key'); }
    const val = src[key];
    if (val && typeof val === 'object') {
      if (!dst[key] || typeof dst[key] !== 'object') dst[key] = {};
      mergeSafe(dst[key], val);
    } else {
      dst[key] = val;
    }
  }
}
window.__applyPayload = mergeSafe;`,
    },
    control: {
      label: 'Naive recursive merge copies __proto__ onto Object.prototype',
      js: `
function mergeNaive(dst, src) {
  for (const key of Object.keys(src)) {
    const val = src[key];
    if (val && typeof val === 'object') {
      if (!dst[key] || typeof dst[key] !== 'object') dst[key] = {};
      mergeNaive(dst[key], val);
    } else {
      dst[key] = val;
    }
  }
}
window.__applyPayload = mergeNaive;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove:
      "if (key === '__proto__' || key === 'constructor' || key === 'prototype') { throw new Error('Blocked unsafe key'); }",
  },
  observe: async (ctx) => {
    await ctx.settle();
    const runner = (
      ctx.win as unknown as {
        __run: () => {
          hasOwnProtoKey: boolean;
          rejected: boolean;
          pollutedPrototype: boolean;
        };
      }
    ).__run;
    return runner();
  },
  expect: {
    'proto-own-key-blocked': {
      treatment: {
        hasOwnProtoKey: true,
        rejected: true,
        pollutedPrototype: false,
      },
      control: {
        hasOwnProtoKey: true,
        rejected: false,
        pollutedPrototype: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
