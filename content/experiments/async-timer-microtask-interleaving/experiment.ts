import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'async-timer-microtask-interleaving',
  title: 'Microtask scheduled in first timer runs before second timer',
  question:
    'Does a Promise.then microtask scheduled inside a setTimeout callback drain before a second setTimeout queued earlier?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage">Timer and microtask interleaving trace</div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = (depth) => {
  return new Promise((resolve) => {
    const stage = document.getElementById('stage');
    const log = [];
    let settled = false;
    const expectedCount = 2 + depth;

    const finish = () => {
      if (settled) return;
      settled = true;
      const followupIdx = log.indexOf('followup-1');
      const timer2Idx = log.indexOf('timer-2');
      const result = {
        log,
        followupBeforeTimer2: followupIdx !== -1 && timer2Idx !== -1 && followupIdx < timer2Idx,
      };
      if (stage) stage.textContent = log.join(' -> ');
      resolve(result);
    };

    const record = (entry) => {
      log.push(entry);
      if (log.length >= expectedCount) {
        finish();
      }
    };

    setTimeout(() => {
      record('timer-1');
      if (typeof window.__scheduleFollowup === 'function') {
        window.__scheduleFollowup(depth, record);
      }
    }, 0);

    setTimeout(() => {
      record('timer-2');
    }, 0);

    setTimeout(finish, 150);
  });
};`,
  },
  params: {
    depth: {
      kind: 'range',
      label: 'Chained microtask depth',
      min: 1,
      max: 2,
      step: 1,
      default: 1,
    },
  },
  variants: {
    treatment: {
      label: 'Queue follow-ups with Promise.resolve().then',
      js: `
window.__useMicrotask = true;
window.__scheduleFollowup = (depth, record) => {
  if (!window.__useMicrotask) return;
  let stepIndex = 1;
  const step = () => {
    record('followup-' + stepIndex);
    if (stepIndex < depth) {
      stepIndex++;
      Promise.resolve().then(step);
    }
  };
  Promise.resolve().then(step);
};`,
    },
    control: {
      label: 'Queue follow-ups with 0 ms setTimeout',
      js: `
window.__scheduleFollowup = (depth, record) => {
  let stepIndex = 1;
  const step = () => {
    record('followup-' + stepIndex);
    if (stepIndex < depth) {
      stepIndex++;
      setTimeout(step, 0);
    }
  };
  setTimeout(step, 0);
};`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useMicrotask = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const depth = typeof ctx.params.depth === 'number' ? ctx.params.depth : 1;
    const runner = (
      ctx.win as unknown as {
        __run: (d: number) => Promise<{
          log: string[];
          followupBeforeTimer2: boolean;
        }>;
      }
    ).__run;
    return await runner(depth);
  },
  expect: {
    'interleave-depth-1': {
      params: { depth: 1 },
      treatment: {
        log: ['timer-1', 'followup-1', 'timer-2'],
        followupBeforeTimer2: true,
      },
      control: {
        log: ['timer-1', 'timer-2', 'followup-1'],
        followupBeforeTimer2: false,
      },
    },
    'interleave-depth-2': {
      params: { depth: 2 },
      treatment: {
        log: ['timer-1', 'followup-1', 'followup-2', 'timer-2'],
        followupBeforeTimer2: true,
      },
      control: {
        log: ['timer-1', 'timer-2', 'followup-1', 'followup-2'],
        followupBeforeTimer2: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
