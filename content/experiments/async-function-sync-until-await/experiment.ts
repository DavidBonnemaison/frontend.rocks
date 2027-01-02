import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'async-function-sync-until-await',
  title: 'Async functions run synchronously until the first await',
  question: 'Does synchronous execution continue inside an async function before reaching await, while code after await is deferred?',
  kind: 'fixture',
  fixture: {
    html: '<div id="log"></div>',
    css: '#log { font-family: monospace; white-space: pre; }',
    js: `
window.__run = async () => {
  const log = [];
  /*@variant*/
  return log;
};
`,
  },
  params: {
    yieldEarly: {
      kind: 'toggle',
      label: 'Await early before push',
      default: false,
    },
  },
  variants: {
    treatment: {
      label: 'Async function with await midway',
      js: `
  async function task() {
    if (window.__params && window.__params.yieldEarly) {
      await Promise.resolve();
    }
    log.push('task:sync');
    await Promise.resolve();
    log.push('task:deferred');
  }

  log.push('outer:start');
  const p = task();
  log.push('outer:after-invoke');
  await p;
  log.push('outer:end');
`,
    },
    control: {
      label: 'Async function with immediate await at start',
      js: `
  async function task() {
    await Promise.resolve();
    log.push('task:sync');
    await Promise.resolve();
    log.push('task:deferred');
  }

  log.push('outer:start');
  const p = task();
  log.push('outer:after-invoke');
  await p;
  log.push('outer:end');
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "log.push('task:sync');",
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __run: () => Promise<string[]> }).__run;
    const order = await run();
    return { order };
  },
  expect: {
    'executes-sync-before-await': {
      params: { yieldEarly: false },
      treatment: {
        order: ['outer:start', 'task:sync', 'outer:after-invoke', 'task:deferred', 'outer:end'],
      },
      control: {
        order: ['outer:start', 'outer:after-invoke', 'task:sync', 'task:deferred', 'outer:end'],
      },
    },
    'deferred-when-yield-early': {
      params: { yieldEarly: true },
      treatment: {
        order: ['outer:start', 'outer:after-invoke', 'task:sync', 'task:deferred', 'outer:end'],
      },
      control: {
        order: ['outer:start', 'outer:after-invoke', 'task:sync', 'task:deferred', 'outer:end'],
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
