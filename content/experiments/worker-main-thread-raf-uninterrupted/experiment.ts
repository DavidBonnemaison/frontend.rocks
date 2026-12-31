import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'worker-main-thread-raf-uninterrupted',
  title: 'Dedicated Worker Offloading Keeps requestAnimationFrame Running',
  question: 'Does running heavy computation in a Dedicated Worker allow requestAnimationFrame to continue firing on the main thread?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">Initializing...</div>`,
    css: `#status { font-family: monospace; font-size: 14px; padding: 12px; }`,
    js: `
window.__frames = [];
let running = true;
const loop = (t) => {
  if (!running) return;
  window.__frames.push(t);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

window.__stop = () => { running = false; };
`
  },
  params: {
    workDurationMs: {
      kind: 'range',
      label: 'Target Work Duration (ms)',
      min: 100,
      max: 500,
      step: 50,
      default: 200,
      unit: 'ms'
    }
  },
  variants: {
    treatment: {
      label: 'Heavy work in Dedicated Worker',
      js: `
window.__runWork = async (durationMs) => {
  const workerCode = 
    'self.onmessage = (e) => {' +
    '  const end = performance.now() + e.data;' +
    '  let count = 0;' +
    '  while (performance.now() < end) { count++; }' +
    '  self.postMessage(count);' +
    '};';
  const blob = new Blob([workerCode], { type: 'application/javascript' });
  const workerUrl = URL.createObjectURL(blob);
  const worker = new Worker(workerUrl);
  await new Promise((resolve) => {
    worker.onmessage = () => {
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
      resolve(null);
    };
    worker.postMessage(durationMs);
  });
};
`
    },
    control: {
      label: 'Heavy work on Main Thread',
      js: `
window.__runWork = async (durationMs) => {
  const end = performance.now() + durationMs;
  let count = 0;
  while (performance.now() < end) {
    count++;
  }
  return count;
};
`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'const worker = new Worker(workerUrl);'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as unknown as {
      __frames: number[];
      __runWork: (d: number) => Promise<unknown>;
      __stop: () => void;
    };
    const durationMs = ctx.params?.workDurationMs ? Number(ctx.params.workDurationMs) : 200;

    win.__frames.length = 0;
    await win.__runWork(durationMs);
    win.__stop();

    const framesCount = win.__frames.length;
    // At 60Hz, 200ms is ~12 frames. Uninterrupted should see >= 4 frames.
    // A blocked main thread will see 0 or 1 frame during the continuous block.
    const framesContinued = framesCount >= 3;
    return {
      framesContinued
    };
  },
  expect: {
    'worker-keeps-raf-running': {
      params: { workDurationMs: 200 },
      treatment: { framesContinued: true },
      control: { framesContinued: false }
    }
  },
  viewport: { width: 480, height: 320 }
});
