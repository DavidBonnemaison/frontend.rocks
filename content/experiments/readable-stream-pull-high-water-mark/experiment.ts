import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'readable-stream-pull-high-water-mark',
  title: 'ReadableStream pull halts when highWaterMark is satisfied',
  question: 'Does a paused ReadableStream stop invoking pull() once the enqueued chunk count reaches highWaterMark?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">Streaming test</div>`,
    js: `
window.__runStream = async (hwm) => {
  let pullCount = 0;
  const stream = new ReadableStream({
    pull(controller) {
      pullCount++;
      controller.enqueue('chunk');
    }
  }, new CountQueuingStrategy({ highWaterMark: hwm }));
  const reader = stream.getReader();
  // Wait multiple microtask/event-loop turns without calling reader.read()
  await new Promise((r) => setTimeout(r, 60));
  return pullCount;
};
`,
  },
  params: {
    targetHwm: {
      kind: 'range',
      label: 'Target HighWaterMark',
      min: 2,
      max: 6,
      step: 1,
      default: 4,
    },
  },
  variants: {
    treatment: {
      label: 'HighWaterMark defined by parameter',
      js: `
window.__evaluate = async (paramVal) => {
  return await window.__runStream(paramVal);
};
`,
    },
    control: {
      label: 'Fixed HighWaterMark of 1',
      js: `
window.__evaluate = async () => {
  return await window.__runStream(1);
};
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'return await window.__runStream(paramVal);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const evaluate = (ctx.win as unknown as { __evaluate: (val: number) => Promise<number> }).__evaluate;
    const paramVal = Number(ctx.params.targetHwm ?? 4);
    const pulls = await evaluate(paramVal);
    return { pulls };
  },
  expect: {
    'pull-halts-at-hwm-4': {
      params: { targetHwm: 4 },
      treatment: { pulls: 4 },
      control: { pulls: 1 },
    },
    'pull-halts-at-hwm-2': {
      params: { targetHwm: 2 },
      treatment: { pulls: 2 },
      control: { pulls: 1 },
    },
  },
  viewport: { width: 640, height: 320 },
});
