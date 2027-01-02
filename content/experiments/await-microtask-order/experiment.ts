import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'await-microtask-order',
  title: 'Awaiting a resolved promise queues a microtask ahead of macrotasks',
  question: 'Does awaiting a resolved promise yield control and resume as a microtask before setTimeout callbacks execute?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">running</div>',
    js: `
window.__log = [];
window.__run = () => {
  const log = window.__log;
  setTimeout(() => {
    log.push('macrotask-timeout');
  }, 0);

  /*@variant*/

  Promise.resolve().then(() => {
    log.push('microtask-then');
  });

  log.push('sync-end');
};
window.__run();
`,
  },
  variants: {
    treatment: {
      label: 'Async function awaiting Promise.resolve()',
      js: `
(async () => {
  log.push('async-start');
  await Promise.resolve();
  log.push('async-resumed');
})();
`,
    },
    control: {
      label: 'Sync function without await',
      js: `
(() => {
  log.push('async-start');
  log.push('async-resumed');
})();
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'await Promise.resolve();',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const log = (ctx.win as unknown as { __log: string[] }).__log || [];
    return {
      log,
    };
  },
  expect: {
    'resumption-is-microtask': {
      treatment: {
        log: [
          'async-start',
          'sync-end',
          'async-resumed',
          'microtask-then',
          'macrotask-timeout',
        ],
      },
      control: {
        log: [
          'async-start',
          'async-resumed',
          'sync-end',
          'microtask-then',
          'macrotask-timeout',
        ],
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
