import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'sequential-await-microtask-turns',
  title: 'Sequential await suspends across multiple microtask turns',
  question: 'Does sequential await of already-resolved promises yield control over multiple microtask turns compared to Promise.all?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    css: '#output { font-family: monospace; }',
    js: `
window.__run = async () => {
  const log = [];
  let microtaskCount = 0;
  const step = () => {
    microtaskCount++;
    log.push('tick-' + microtaskCount);
    if (microtaskCount < 4) {
      queueMicrotask(step);
    }
  };
  queueMicrotask(step);

  /*@variant*/

  return log;
};
`,
  },
  variants: {
    treatment: {
      label: 'Sequential awaits',
      js: `
  const p1 = Promise.resolve('a');
  const p2 = Promise.resolve('b');
  const p3 = Promise.resolve('c');
  const r1 = await p1;
  log.push('await-1');
  const r2 = await p2;
  log.push('await-2');
  const r3 = await p3;
  log.push('await-3');
`,
    },
    control: {
      label: 'Concurrent Promise.all',
      js: `
  const p1 = Promise.resolve('a');
  const p2 = Promise.resolve('b');
  const p3 = Promise.resolve('c');
  const results = await Promise.all([p1, p2, p3]);
  log.push('await-all');
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'log.push(\'await-2\');',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __run: () => Promise<string[]> }).__run;
    const log = await run();
    return { log };
  },
  expect: {
    'interleaved-microtasks': {
      treatment: {
        log: [
          'tick-1',
          'await-1',
          'tick-2',
          'await-2',
          'tick-3',
          'await-3',
          'tick-4',
        ],
      },
      control: {
        log: [
          'tick-1',
          'tick-2',
          'await-all',
          'tick-3',
          'tick-4',
        ],
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
