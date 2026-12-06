import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'idempotency-serial-queue-preserves-order',
  title: 'FIFO serial queue preserves mutation order over slow writes',
  question:
    'Does a FIFO serial queue ensure an earlier slow write completes before a later fast write so final server state matches the last action?',
  kind: 'fixture',
  fixture: {
    html: '<div id="state"><span id="server-val">draft</span><span id="order"></span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #state { display: flex; gap: 8px; }',
    js: `
window.__run = async (slowDelayMs) => {
  const valEl = document.getElementById('server-val');
  const orderEl = document.getElementById('order');
  let serverValue = 'draft';
  const commitOrder = [];
  let queueTail = Promise.resolve();

  function commitWrite(seq, value, waitForSlow) {
    const transport = waitForSlow
      ? new Promise((resolve) => setTimeout(resolve, slowDelayMs))
      : Promise.resolve();
    return transport.then(() => {
      serverValue = value;
      commitOrder.push(seq);
      valEl.textContent = serverValue;
      orderEl.textContent = commitOrder.join(',');
    });
  }

  function dispatch(seq, value, waitForSlow) {
    if (window.__useSerialQueue) {
      queueTail = queueTail.then(() => commitWrite(seq, value, waitForSlow));
      return queueTail;
    }
    return commitWrite(seq, value, waitForSlow);
  }

  const p1 = dispatch(1, 'v1-old', true);
  const p2 = dispatch(2, 'v2-latest', false);
  await Promise.all([p1, p2]);

  return {
    finalServerValue: valEl.textContent,
    commitOrder,
    preservedLatest: valEl.textContent === 'v2-latest',
  };
};
`,
  },
  params: {
    slowDelayMs: {
      kind: 'range',
      label: 'First Write Delay',
      min: 10,
      max: 50,
      step: 20,
      default: 10,
      unit: 'ms',
    },
  },
  variants: {
    treatment: {
      label: 'Drain mutations sequentially through a FIFO serial queue',
      js: 'window.__useSerialQueue = true;',
    },
    control: {
      label: 'Dispatch concurrent fire-and-forget mutations',
      js: 'window.__useSerialQueue = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useSerialQueue = true;',
  },
  observe: async (ctx) => {
    const slowDelayMs =
      typeof ctx.params.slowDelayMs === 'number' ? ctx.params.slowDelayMs : 10;
    const runner = (
      ctx.win as unknown as {
        __run: (d: number) => Promise<{
          finalServerValue: string;
          commitOrder: number[];
          preservedLatest: boolean;
        }>;
      }
    ).__run;
    return await runner(slowDelayMs);
  },
  expect: {
    'slow-delay-10': {
      params: { slowDelayMs: 10 },
      treatment: {
        finalServerValue: 'v2-latest',
        commitOrder: [1, 2],
        preservedLatest: true,
      },
      control: {
        finalServerValue: 'v1-old',
        commitOrder: [2, 1],
        preservedLatest: false,
      },
    },
    'slow-delay-30': {
      params: { slowDelayMs: 30 },
      treatment: {
        finalServerValue: 'v2-latest',
        commitOrder: [1, 2],
        preservedLatest: true,
      },
      control: {
        finalServerValue: 'v1-old',
        commitOrder: [2, 1],
        preservedLatest: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
