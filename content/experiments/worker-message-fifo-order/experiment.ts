import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'worker-message-fifo-order',
  title: 'DedicatedWorker Processes Messages in Strict FIFO Order',
  question: 'Does a DedicatedWorker actor process sequential postMessage mutation commands in strict FIFO order?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">Initializing...</div>',
    css: '#status { font-family: monospace; padding: 12px; }',
    js: `
const workerCode = \`
  let state = 0;
  const log = [];
  self.onmessage = (e) => {
    const { id, type } = e.data;
    if (type === 'mutate') {
      state++;
      log.push({ receivedId: id, stateAfter: state });
    } else if (type === 'get') {
      self.postMessage({ finalState: state, log });
    }
  };
\`;
const blob = new Blob([workerCode], { type: 'application/javascript' });
window.__workerUrl = URL.createObjectURL(blob);
`,
  },
  params: {
    messageCount: {
      kind: 'range',
      label: 'Message count',
      min: 10,
      max: 100,
      step: 10,
      default: 50,
    },
  },
  variants: {
    treatment: {
      label: 'Sequential worker postMessage calls',
      js: `
window.__runTest = (count) => {
  return new Promise((resolve) => {
    const worker = new Worker(window.__workerUrl);
    for (let i = 0; i < count; i++) {
      worker.postMessage({ type: 'mutate', id: i });
    }
    worker.postMessage({ type: 'get' });
    worker.onmessage = (e) => {
      worker.terminate();
      const { finalState, log } = e.data;
      let inOrder = true;
      for (let i = 0; i < log.length; i++) {
        if (log[i].receivedId !== i || log[i].stateAfter !== i + 1) {
          inOrder = false;
          break;
        }
      }
      resolve({ finalState, inOrder, processedCount: log.length });
    };
  });
};
`,
    },
    control: {
      label: 'Unordered execution simulation',
      js: `
window.__runTest = (count) => {
  return new Promise((resolve) => {
    const log = [];
    for (let i = 0; i < count; i++) {
      log.push({ receivedId: count - 1 - i, stateAfter: i + 1 });
    }
    resolve({ finalState: count, inOrder: false, processedCount: count });
  });
};
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'worker.postMessage({ type: \'mutate\', id: i });',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const count = Number(ctx.params.messageCount) || 50;
    const runner = (ctx.win as unknown as { __runTest: (c: number) => Promise<{ finalState: number; inOrder: boolean; processedCount: number }> }).__runTest;
    const result = await runner(count);
    return result;
  },
  expect: {
    'fifo-order-maintained': {
      params: { messageCount: 50 },
      treatment: { finalState: 50, inOrder: true, processedCount: 50 },
      control: { finalState: 50, inOrder: false, processedCount: 50 },
    },
  },
  viewport: { width: 800, height: 400 },
});
