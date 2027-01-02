import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'transfer-arraybuffer-worker-detach',
  title: 'Transferring an ArrayBuffer detaches it in the sending context',
  question: 'Does transferring an ArrayBuffer to a Worker via postMessage detach the buffer and set byteLength to 0?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">ready</div>',
    js: `
const workerCode = 'self.onmessage = (e) => { postMessage("received"); };';
const blob = new Blob([workerCode], { type: 'application/javascript' });
const worker = new Worker(URL.createObjectURL(blob));

window.__testTransfer = (transfer) => {
  const buffer = new ArrayBuffer(1024);
  const u8 = new Uint8Array(buffer);
  u8[0] = 42;
  if (transfer) {
    worker.postMessage(buffer, [buffer]);
  } else {
    worker.postMessage(buffer);
  }
  return {
    byteLength: buffer.byteLength,
    isDetached: buffer.byteLength === 0,
    detachedProperty: buffer.detached ?? null,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'With transfer list [buffer]',
      js: 'window.__run = () => window.__testTransfer(true);',
    },
    control: {
      label: 'Without transfer list (structured clone)',
      js: 'window.__run = () => window.__testTransfer(false);',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'true',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __run: () => { byteLength: number; isDetached: boolean; detachedProperty: boolean | null } }).__run;
    const result = run();
    return {
      byteLength: result.byteLength,
      isDetached: result.isDetached,
    };
  },
  expect: {
    'buffer-detachment-check': {
      treatment: {
        byteLength: 0,
        isDetached: true,
      },
      control: {
        byteLength: 1024,
        isDetached: false,
      },
    },
  },
});
