import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'concurrent-priority-lane-preempts-low-work',
  title: 'Cooperative MessageChannel yielding lets urgent task preempt low work',
  question:
    'Does yielding between low-priority chunks over MessageChannel let an urgent task commit before remaining low chunks finish?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><span id="urgent">idle</span><span id="low">0</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #stage { display: flex; gap: 8px; }',
    js: `
window.__run = (lowChunks) => {
  const urgentEl = document.getElementById('urgent');
  const lowEl = document.getElementById('low');
  urgentEl.textContent = 'idle';
  lowEl.textContent = '0';

  const log = [];
  let lowDone = 0;
  let urgentDone = false;
  let lowCompletedAtUrgent = -1;

  return new Promise((resolve) => {
    const ch = new MessageChannel();

    function maybeFinish() {
      if (lowDone === lowChunks && urgentDone) {
        ch.port1.onmessage = null;
        ch.port1.close();
        ch.port2.close();
        resolve({
          sequence: log,
          urgentCommittedBeforeLowFinish: lowCompletedAtUrgent < lowChunks,
          lowCompletedAtUrgent,
          finalLowCount: lowDone,
          finalUrgentStatus: urgentEl.textContent,
        });
      }
    }

    function runLowChunk(index) {
      lowDone = index;
      lowEl.textContent = String(lowDone);
      log.push('low-' + index);

      if (index === 1) {
        ch.port2.postMessage({ kind: 'urgent' });
      }

      if (index < lowChunks) {
        if (window.__cooperativeYield) {
          ch.port2.postMessage({ kind: 'low', next: index + 1 });
        } else {
          runLowChunk(index + 1);
        }
      } else {
        maybeFinish();
      }
    }

    ch.port1.onmessage = (event) => {
      const msg = event.data;
      if (msg.kind === 'urgent') {
        urgentDone = true;
        lowCompletedAtUrgent = lowDone;
        urgentEl.textContent = 'committed';
        log.push('urgent');
        maybeFinish();
      } else if (msg.kind === 'low') {
        runLowChunk(msg.next);
      }
    };

    runLowChunk(1);
  });
};
`,
  },
  params: {
    lowChunks: {
      kind: 'range',
      label: 'Low-Priority Chunks',
      min: 3,
      max: 7,
      step: 2,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Yield between low-priority chunks over MessageChannel',
      js: 'window.__cooperativeYield = true;',
    },
    control: {
      label: 'Execute all low-priority chunks without yielding',
      js: 'window.__cooperativeYield = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__cooperativeYield = true;',
  },
  observe: async (ctx) => {
    const lowChunks = typeof ctx.params.lowChunks === 'number' ? ctx.params.lowChunks : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          sequence: string[];
          urgentCommittedBeforeLowFinish: boolean;
          lowCompletedAtUrgent: number;
          finalLowCount: number;
          finalUrgentStatus: string;
        }>;
      }
    ).__run;
    return await runner(lowChunks);
  },
  expect: {
    'low-chunks-3': {
      params: { lowChunks: 3 },
      treatment: {
        sequence: ['low-1', 'urgent', 'low-2', 'low-3'],
        urgentCommittedBeforeLowFinish: true,
        lowCompletedAtUrgent: 1,
        finalLowCount: 3,
        finalUrgentStatus: 'committed',
      },
      control: {
        sequence: ['low-1', 'low-2', 'low-3', 'urgent'],
        urgentCommittedBeforeLowFinish: false,
        lowCompletedAtUrgent: 3,
        finalLowCount: 3,
        finalUrgentStatus: 'committed',
      },
    },
    'low-chunks-5': {
      params: { lowChunks: 5 },
      treatment: {
        sequence: ['low-1', 'urgent', 'low-2', 'low-3', 'low-4', 'low-5'],
        urgentCommittedBeforeLowFinish: true,
        lowCompletedAtUrgent: 1,
        finalLowCount: 5,
        finalUrgentStatus: 'committed',
      },
      control: {
        sequence: ['low-1', 'low-2', 'low-3', 'low-4', 'low-5', 'urgent'],
        urgentCommittedBeforeLowFinish: false,
        lowCompletedAtUrgent: 5,
        finalLowCount: 5,
        finalUrgentStatus: 'committed',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
