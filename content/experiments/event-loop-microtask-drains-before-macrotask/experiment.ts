import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'event-loop-microtask-drains-before-macrotask',
  title: 'Microtasks drain nested callbacks before next macrotask',
  question: 'Do queued and nested microtasks drain completely before an earlier 0 ms setTimeout?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage">Event loop microtask drain trace</div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = (depth) => {
  return new Promise((resolve) => {
    const stage = document.getElementById('stage');
    if (!stage) throw new Error('missing stage');
    const log = ['sync-start'];
    let settled = false;

    const finish = () => {
      if (!settled) {
        settled = true;
        const timerIndex = log.indexOf('timer-0ms');
        const microtasksBeforeTimer = timerIndex >= 2 ? timerIndex - 2 : 0;
        stage.textContent = log.join(' -> ');
        resolve({ log, microtasksBeforeTimer });
      }
    };

    const hasScheduler = typeof window.__enqueueVariant === 'function';
    let targetCount = 3;

    const maybeFinish = () => {
      if (log.length >= targetCount) {
        finish();
      }
    };

    setTimeout(() => {
      log.push('timer-0ms');
      maybeFinish();
    }, 0);

    if (hasScheduler) {
      const scheduled = window.__enqueueVariant(depth, (label) => {
        log.push(label);
        maybeFinish();
      });
      if (scheduled !== false) {
        targetCount = 3 + depth;
      }
    }

    log.push('sync-end');
    setTimeout(finish, 250);
  });
};
`,
  },
  params: {
    depth: {
      kind: 'range',
      label: 'Nested Microtask Depth',
      min: 1,
      max: 3,
      step: 1,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Queued with queueMicrotask and nested Promise.then',
      js: `
window.__useMicrotasks = true;
window.__enqueueVariant = (depth, record) => {
  if (!window.__useMicrotasks) return false;
  const step = (level) => {
    const schedule = level === 1 ? queueMicrotask : (fn) => Promise.resolve().then(fn);
    schedule(() => {
      record('micro-' + level);
      if (level < depth) {
        step(level + 1);
      }
    });
  };
  step(1);
  return true;
};
`,
    },
    control: {
      label: 'Chained 0 ms setTimeout macrotask timers',
      js: `
window.__enqueueVariant = (depth, record) => {
  const step = (level) => {
    setTimeout(() => {
      record('macro-' + level);
      if (level < depth) {
        step(level + 1);
      }
    }, 0);
  };
  step(1);
  return true;
};
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useMicrotasks = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const depth = typeof ctx.params.depth === 'number' ? ctx.params.depth : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (d: number) => Promise<{ log: string[]; microtasksBeforeTimer: number }>;
      }
    ).__run;
    return await runner(depth);
  },
  expect: {
    'drain-depth-1': {
      params: { depth: 1 },
      treatment: {
        log: ['sync-start', 'sync-end', 'micro-1', 'timer-0ms'],
        microtasksBeforeTimer: 1,
      },
      control: {
        log: ['sync-start', 'sync-end', 'timer-0ms', 'macro-1'],
        microtasksBeforeTimer: 0,
      },
    },
    'drain-depth-3': {
      params: { depth: 3 },
      treatment: {
        log: ['sync-start', 'sync-end', 'micro-1', 'micro-2', 'micro-3', 'timer-0ms'],
        microtasksBeforeTimer: 3,
      },
      control: {
        log: ['sync-start', 'sync-end', 'timer-0ms', 'macro-1', 'macro-2', 'macro-3'],
        microtasksBeforeTimer: 0,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
