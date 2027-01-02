import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'inp-chunked-yield-allows-interleaved-task',
  title: 'Yielding between work chunks lets a queued task interleave',
  question:
    'Does yielding between six work chunks with setTimeout(0) let a queued task run before chunk six finishes?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">idle</div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (unitMs) => {
  return new Promise((resolve) => {
    const statusEl = document.getElementById('status');
    const totalChunks = 6;
    const log = [];
    let urgentRan = false;
    let chunksDone = false;

    function busyWait(ms) {
      const end = performance.now() + ms;
      while (performance.now() < end) {}
    }

    function maybeFinish() {
      if (urgentRan && chunksDone) {
        const urgentIndex = log.indexOf('urgent-task');
        const lastChunkIndex = log.indexOf('chunk-6');
        statusEl.textContent = log.join(',');
        resolve({
          log,
          urgentIndex,
          lastChunkIndex,
          interleavedBeforeCompletion: urgentIndex !== -1 && urgentIndex < lastChunkIndex,
        });
      }
    }

    function scheduleUrgentTask() {
      setTimeout(() => {
        log.push('urgent-task');
        urgentRan = true;
        maybeFinish();
      }, 0);
    }

    if (window.__monolithicLoop) {
      for (let i = 1; i <= totalChunks; i++) {
        busyWait(unitMs);
        log.push('chunk-' + i);
        if (i === 1) {
          scheduleUrgentTask();
        }
      }
      chunksDone = true;
      maybeFinish();
    } else {
      function runChunk(i) {
        busyWait(unitMs);
        log.push('chunk-' + i);
        if (i === 1) {
          scheduleUrgentTask();
        }
        if (i < totalChunks) {
          setTimeout(() => runChunk(i + 1), 0);
        } else {
          chunksDone = true;
          maybeFinish();
        }
      }
      runChunk(1);
    }
  });
};
`,
  },
  params: {
    unitMs: {
      kind: 'range',
      label: 'Work Unit Duration',
      min: 4,
      max: 12,
      step: 4,
      default: 4,
      unit: 'ms',
    },
  },
  variants: {
    treatment: {
      label: 'Run all six work units in one synchronous loop',
      js: 'window.__monolithicLoop = true;',
    },
    control: {
      label: 'Yield with setTimeout(0) after each work unit',
      js: 'window.__monolithicLoop = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__monolithicLoop = true;',
  },
  observe: async (ctx) => {
    const unitMs = typeof ctx.params.unitMs === 'number' ? ctx.params.unitMs : 4;
    const runner = (
      ctx.win as unknown as {
        __run: (ms: number) => Promise<{
          log: string[];
          urgentIndex: number;
          lastChunkIndex: number;
          interleavedBeforeCompletion: boolean;
        }>;
      }
    ).__run;
    return await runner(unitMs);
  },
  expect: {
    'unit-4ms': {
      params: { unitMs: 4 },
      treatment: {
        log: ['chunk-1', 'chunk-2', 'chunk-3', 'chunk-4', 'chunk-5', 'chunk-6', 'urgent-task'],
        urgentIndex: 6,
        lastChunkIndex: 5,
        interleavedBeforeCompletion: false,
      },
      control: {
        log: ['chunk-1', 'urgent-task', 'chunk-2', 'chunk-3', 'chunk-4', 'chunk-5', 'chunk-6'],
        urgentIndex: 1,
        lastChunkIndex: 6,
        interleavedBeforeCompletion: true,
      },
    },
    'unit-8ms': {
      params: { unitMs: 8 },
      treatment: {
        log: ['chunk-1', 'chunk-2', 'chunk-3', 'chunk-4', 'chunk-5', 'chunk-6', 'urgent-task'],
        urgentIndex: 6,
        lastChunkIndex: 5,
        interleavedBeforeCompletion: false,
      },
      control: {
        log: ['chunk-1', 'urgent-task', 'chunk-2', 'chunk-3', 'chunk-4', 'chunk-5', 'chunk-6'],
        urgentIndex: 1,
        lastChunkIndex: 6,
        interleavedBeforeCompletion: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
