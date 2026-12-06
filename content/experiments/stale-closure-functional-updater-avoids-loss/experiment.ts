import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'stale-closure-functional-updater-avoids-loss',
  title: 'Functional state updater avoids stale batch overwrites',
  question:
    'Does queuing prev => prev + 1 reach the batched total while closed-over count + 1 overwrites to 1?',
  kind: 'fixture',
  fixture: {
    html: '<div id="counter"><span id="count">0</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #counter { font-size: 16px; }',
    js: `
window.__run = (updates) => {
  const countEl = document.getElementById('count');
  let committedState = 0;
  const queue = [];

  function enqueueUpdate(nextOrUpdater) {
    queue.push(nextOrUpdater);
  }

  function flushQueue() {
    let next = committedState;
    for (const item of queue) {
      next = typeof item === 'function' ? item(next) : item;
    }
    queue.length = 0;
    committedState = next;
    countEl.textContent = String(committedState);
  }

  function renderAndBatch() {
    const count = committedState;
    for (let i = 0; i < updates; i += 1) {
      if (window.__useFunctionalUpdater) {
        enqueueUpdate((prev) => prev + 1);
      } else {
        enqueueUpdate(count + 1);
      }
    }
  }

  renderAndBatch();
  const queuedUpdates = queue.length;
  flushQueue();

  return {
    queuedUpdates,
    finalCount: committedState,
    domText: countEl.textContent,
    lostUpdates: queuedUpdates - committedState,
  };
};
`,
  },
  params: {
    updates: {
      kind: 'range',
      label: 'Batched Updates',
      min: 2,
      max: 6,
      step: 1,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Queue functional updaters (prev => prev + 1)',
      js: 'window.__useFunctionalUpdater = true;',
    },
    control: {
      label: 'Queue direct values referencing closed-over count + 1',
      js: 'window.__useFunctionalUpdater = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useFunctionalUpdater = true;',
  },
  observe: async (ctx) => {
    const updates = typeof ctx.params.updates === 'number' ? ctx.params.updates : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          queuedUpdates: number;
          finalCount: number;
          domText: string;
          lostUpdates: number;
        };
      }
    ).__run;
    return runner(updates);
  },
  expect: {
    'batch-3': {
      params: { updates: 3 },
      treatment: {
        queuedUpdates: 3,
        finalCount: 3,
        domText: '3',
        lostUpdates: 0,
      },
      control: {
        queuedUpdates: 3,
        finalCount: 1,
        domText: '1',
        lostUpdates: 2,
      },
    },
    'batch-5': {
      params: { updates: 5 },
      treatment: {
        queuedUpdates: 5,
        finalCount: 5,
        domText: '5',
        lostUpdates: 0,
      },
      control: {
        queuedUpdates: 5,
        finalCount: 1,
        domText: '1',
        lostUpdates: 4,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
