import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'inp-blocking-task-delays-next-raf',
  title: 'Synchronous blocking task delays requestAnimationFrame paint',
  question:
    'Does a synchronous busy loop delay a queued requestAnimationFrame callback past the block while deferring work lets rAF run first?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">idle</div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (blockMs) => {
  return new Promise((resolve) => {
    const statusEl = document.getElementById('status');
    const sequence = [];
    let rafElapsed = 0;
    let workDone = false;
    let rafDone = false;
    const t0 = performance.now();

    function maybeResolve() {
      if (workDone && rafDone) {
        statusEl.textContent = sequence.join('->');
        resolve({
          sequence,
          rafRanBeforeWork: sequence[0] === 'raf',
          delayedByBlock: rafElapsed >= blockMs,
          status: statusEl.textContent,
        });
      }
    }

    function runHeavyLoop() {
      const target = performance.now() + blockMs + 2;
      while (performance.now() < target) {}
      sequence.push('work');
      workDone = true;
      maybeResolve();
    }

    if (window.__blockSynchronously) {
      requestAnimationFrame(() => {
        rafElapsed = performance.now() - t0;
        sequence.push('raf');
        rafDone = true;
        maybeResolve();
      });
      runHeavyLoop();
    } else {
      requestAnimationFrame(() => {
        rafElapsed = performance.now() - t0;
        sequence.push('raf');
        rafDone = true;
        setTimeout(runHeavyLoop, 0);
      });
    }
  });
};
`,
  },
  params: {
    blockMs: {
      kind: 'range',
      label: 'Blocking Task Duration',
      min: 70,
      max: 110,
      step: 20,
      default: 70,
      unit: 'ms',
    },
  },
  variants: {
    treatment: {
      label: 'Run blocking loop synchronously before next paint',
      js: 'window.__blockSynchronously = true;',
    },
    control: {
      label: 'Yield frame via rAF before deferred macrotask work',
      js: 'window.__blockSynchronously = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__blockSynchronously = true;',
  },
  observe: async (ctx) => {
    const blockMs = typeof ctx.params.blockMs === 'number' ? ctx.params.blockMs : 70;
    const runner = (
      ctx.win as unknown as {
        __run: (ms: number) => Promise<{
          sequence: string[];
          rafRanBeforeWork: boolean;
          delayedByBlock: boolean;
          status: string;
        }>;
      }
    ).__run;
    return await runner(blockMs);
  },
  expect: {
    'block-70ms': {
      params: { blockMs: 70 },
      treatment: {
        sequence: ['work', 'raf'],
        rafRanBeforeWork: false,
        delayedByBlock: true,
        status: 'work->raf',
      },
      control: {
        sequence: ['raf', 'work'],
        rafRanBeforeWork: true,
        delayedByBlock: false,
        status: 'raf->work',
      },
    },
    'block-110ms': {
      params: { blockMs: 110 },
      treatment: {
        sequence: ['work', 'raf'],
        rafRanBeforeWork: false,
        delayedByBlock: true,
        status: 'work->raf',
      },
      control: {
        sequence: ['raf', 'work'],
        rafRanBeforeWork: true,
        delayedByBlock: false,
        status: 'raf->work',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
