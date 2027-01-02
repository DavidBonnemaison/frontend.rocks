import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'http-parallel-vs-sequential-fetch',
  title: 'Concurrent vs Sequential Request Dispatch',
  question: 'Does issuing multiple fetch requests concurrently via Promise.all initiate them simultaneously instead of waiting for each response in sequence?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out">pending</div>',
    js: `
      function timedRequest(delayMs) {
        return new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      window.__runBatch = async () => {
        const starts = [];
        const tracked = (id, ms) => {
          starts.push({ id, start: performance.now() });
          return timedRequest(ms).then(() => ({ id, end: performance.now() }));
        };
        /*@variant*/
        return starts;
      };
    `,
  },
  variants: {
    treatment: {
      label: 'Concurrent dispatch (Promise.all)',
      js: `await Promise.all([tracked('a', 60), tracked('b', 60)]);`,
    },
    control: {
      label: 'Sequential dispatch (await waterfall)',
      js: `await tracked('a', 60); await tracked('b', 60);`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `await Promise.all([tracked('a', 60), tracked('b', 60)]);`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as {
      __runBatch: () => Promise<Array<{ id: string; start: number }>>;
    }).__runBatch;
    const starts = await run();
    if (starts.length < 2) return { startedTogether: null };
    const deltaMs = Math.abs(starts[1].start - starts[0].start);
    return { startedTogether: deltaMs < 20 };
  },
  expect: {
    'concurrent-dispatch-overlap': {
      treatment: { startedTogether: true },
      control: { startedTogether: false },
    },
  },
  viewport: { width: 640, height: 320 },
});
