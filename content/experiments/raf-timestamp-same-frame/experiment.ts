import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'raf-timestamp-same-frame',
  title: 'rAF callbacks in the same frame receive identical timestamps',
  question: 'Does requestAnimationFrame pass the exact same timestamp argument to all callbacks queued for the same frame, even when the first callback blocks execution?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">Measuring rAF timestamps...</div>',
    css: 'body { font-family: monospace; padding: 16px; }',
    js: `
window.__run = (blockMs) => new Promise((resolve) => {
  let t1 = null;
  let t2 = null;
  /*@variant*/
});
`,
  },
  params: {
    blockMs: {
      kind: 'range',
      label: 'Blocking duration (ms)',
      min: 5,
      max: 50,
      step: 5,
      default: 15,
      unit: 'ms',
    },
  },
  variants: {
    treatment: {
      label: 'Read passed rAF timestamp argument',
      js: `
  requestAnimationFrame((timestamp1) => {
    t1 = timestamp1;
    const start = performance.now();
    while (performance.now() - start < blockMs) {
      // synchronous block
    }
  });
  requestAnimationFrame((timestamp2) => {
    t2 = timestamp2;
    resolve({ t1, t2, diff: t2 - t1, identical: t1 === t2 });
  });`,
    },
    control: {
      label: 'Read live performance.now() inside callbacks',
      js: `
  requestAnimationFrame(() => {
    t1 = performance.now();
    const start = performance.now();
    while (performance.now() - start < blockMs) {
      // synchronous block
    }
  });
  requestAnimationFrame(() => {
    t2 = performance.now();
    resolve({ t1, t2, diff: t2 - t1, identical: t1 === t2 });
  });`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 't1 = timestamp1;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const blockMs = (ctx.params?.blockMs as number) ?? 15;
    const runner = (ctx.win as unknown as { __run: (ms: number) => Promise<{ diff: number; identical: boolean }> }).__run;
    const result = await runner(blockMs);
    return {
      sameTimestamp: result.identical,
      zeroDiff: result.diff === 0,
    };
  },
  expect: {
    'same-frame-timestamp-identical': {
      params: { blockMs: 15 },
      treatment: { sameTimestamp: true, zeroDiff: true },
      control: { sameTimestamp: false, zeroDiff: false },
    },
  },
  viewport: { width: 640, height: 320 },
});
