import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'mutation-observer-microtask-batching',
  title: 'MutationObserver batches synchronous DOM edits into one microtask',
  question:
    'Do synchronous DOM mutations deliver one batched MutationRecord array in a microtask before setTimeout(0), while takeRecords() drains them?',
  kind: 'fixture',
  fixture: {
    html: '<ul id="list"></ul>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (mutationCount) => {
  return new Promise((resolve) => {
    const list = document.getElementById('list');
    list.textContent = '';
    const log = [];
    let callbackInvocations = 0;
    let callbackRecords = 0;

    const observer = new MutationObserver((records) => {
      callbackInvocations += 1;
      callbackRecords += records.length;
      log.push('observer');
    });
    observer.observe(list, { childList: true });

    for (let i = 0; i < mutationCount; i += 1) {
      const item = document.createElement('li');
      item.textContent = 'item-' + i;
      list.appendChild(item);
    }

    let drainedRecords = 0;
    if (window.__mode !== 'microtask') {
      drainedRecords = observer.takeRecords().length;
    }

    setTimeout(() => {
      log.push('timeout');
      observer.disconnect();
      resolve({
        mutationCount,
        callbackInvocations,
        callbackRecords,
        drainedRecords,
        sequence: log,
      });
    }, 0);
  });
};
`,
  },
  params: {
    mutationCount: {
      kind: 'range',
      label: 'Synchronous Mutations',
      min: 3,
      max: 9,
      step: 3,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Flush batched records in microtask before setTimeout(0)',
      js: "window.__mode = 'microtask';",
    },
    control: {
      label: 'Drain queued records synchronously via takeRecords()',
      js: "window.__mode = 'takeRecords';",
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "window.__mode = 'microtask';",
  },
  observe: async (ctx) => {
    const mutationCount =
      typeof ctx.params.mutationCount === 'number' ? ctx.params.mutationCount : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          mutationCount: number;
          callbackInvocations: number;
          callbackRecords: number;
          drainedRecords: number;
          sequence: string[];
        }>;
      }
    ).__run;
    return await runner(mutationCount);
  },
  expect: {
    'batch-3-mutations': {
      params: { mutationCount: 3 },
      treatment: {
        mutationCount: 3,
        callbackInvocations: 1,
        callbackRecords: 3,
        drainedRecords: 0,
        sequence: ['observer', 'timeout'],
      },
      control: {
        mutationCount: 3,
        callbackInvocations: 0,
        callbackRecords: 0,
        drainedRecords: 3,
        sequence: ['timeout'],
      },
    },
    'batch-6-mutations': {
      params: { mutationCount: 6 },
      treatment: {
        mutationCount: 6,
        callbackInvocations: 1,
        callbackRecords: 6,
        drainedRecords: 0,
        sequence: ['observer', 'timeout'],
      },
      control: {
        mutationCount: 6,
        callbackInvocations: 0,
        callbackRecords: 0,
        drainedRecords: 6,
        sequence: ['timeout'],
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
