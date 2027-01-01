import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'interval-ticks-per-animation-frame',
  title: 'Multiple timer ticks between requestAnimationFrame callbacks',
  question: 'Can a high-frequency setInterval fire multiple times between consecutive requestAnimationFrame executions?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">Testing timer frequency...</div>`,
    js: `
window.__run = () => new Promise((resolve) => {
  let timerCount = 0;
  let maxTicksBetweenFrames = 0;
  let lastTimerSnapshot = 0;
  let frameCount = 0;
  let active = true;

  /*@variant*/

  const onFrame = () => {
    if (!active) return;
    frameCount++;
    const deltaTicks = timerCount - lastTimerSnapshot;
    lastTimerSnapshot = timerCount;
    if (frameCount > 1 && deltaTicks > maxTicksBetweenFrames) {
      maxTicksBetweenFrames = deltaTicks;
    }
    if (frameCount >= 10) {
      active = false;
      if (timerId !== null) clearInterval(timerId);
      resolve({ maxTicksBetweenFrames, frameCount, timerCount });
      return;
    }
    requestAnimationFrame(onFrame);
  };

  requestAnimationFrame(onFrame);
});
`,
  },
  variants: {
    treatment: {
      label: 'High frequency setInterval (1ms)',
      js: `
const timerId = setInterval(() => {
  if (!active) return;
  timerCount++;
}, 1);
`,
    },
    control: {
      label: 'Synchronized with requestAnimationFrame only',
      js: `
const timerId = null;
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'timerCount++;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __run: () => Promise<{ maxTicksBetweenFrames: number; frameCount: number; timerCount: number }> }).__run;
    const result = await run();
    return {
      multipleTicksDetected: result.maxTicksBetweenFrames > 1,
    };
  },
  expect: {
    'multiple-timer-ticks-per-frame': {
      treatment: { multipleTicksDetected: true },
      control: { multipleTicksDetected: false },
    },
  },
  viewport: { width: 640, height: 360 },
});
