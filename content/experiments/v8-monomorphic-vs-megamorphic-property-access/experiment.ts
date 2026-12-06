import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'v8-monomorphic-vs-megamorphic-property-access',
  title: 'Monomorphic uniform-shape reads vs 16-shape delete transitions',
  question:
    'Does reading properties across 16 heterogeneous object shapes with delete transitions take at least 1.5x longer than reading the same properties from uniform shapes?',
  kind: 'measured',
  fixture: {
    html: '<div id="status"></div>',
    js: `
(() => {
  function diversifyShape(obj, i) {
    const extra = i & 15;
    for (let k = 0; k < extra; k++) {
      obj['p' + k] = k;
    }
    obj.tmp = 1;
    delete obj.tmp;
  }
  const items = new Array(64);
  for (let i = 0; i < 64; i++) {
    const obj = {};
    /*@variant*/
    obj.a = i;
    obj.b = i + 1;
    obj.c = i + 2;
    obj.d = i + 3;
    items[i] = obj;
  }
  function readSum(o) {
    return o.a + o.b + o.c + o.d;
  }
  window.__runPass = (iterations) => {
    let acc = 0;
    for (let i = 0; i < iterations; i++) {
      acc = (acc + readSum(items[i & 63])) | 0;
    }
    return acc;
  };
})();`,
  },
  params: {
    iterations: {
      kind: 'range',
      label: 'Property read iterations',
      min: 1000000,
      max: 4000000,
      step: 500000,
      default: 3000000,
    },
  },
  variants: {
    treatment: {
      label: '16 distinct shapes with delete transitions',
      js: 'diversifyShape(obj, i);',
    },
    control: {
      label: 'Single uniform object shape',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'diversifyShape(obj, i);',
  },
  measured: { repeat: 15, metric: 'durationMs', minRatio: 1.5 },
  observe: async (ctx) => {
    await ctx.settle();
    const iterations = typeof ctx.params.iterations === 'number' ? ctx.params.iterations : 3000000;
    const fn = (ctx.win as unknown as { __runPass: (n: number) => number }).__runPass;
    const warm = fn(50000);
    const t0 = ctx.win.performance.now();
    const acc = fn(iterations) + (warm & 0);
    const durationMs = ctx.win.performance.now() - t0;
    return acc >= 0 ? durationMs : 0;
  },
  expect: {
    'megamorphic-slower-than-monomorphic': {
      params: { iterations: 3000000 },
      treatment: null,
      control: null,
    },
  },
  viewport: { width: 800, height: 600 },
});
