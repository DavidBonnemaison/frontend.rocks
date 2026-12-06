import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'interleaved-writes-reads-layout-thrashing',
  title: 'Interleaving geometric writes and reads causes layout thrashing',
  question: 'Does interleaving width writes with offsetHeight reads take significantly longer than batching all writes before reads?',
  kind: 'measured',
  fixture: {
    html: '<div id="container"></div>',
    css: `
#container { display: flex; flex-direction: column; }
.item { width: 100px; height: 10px; }
`,
    js: `
const container = document.getElementById('container');
for (let i = 0; i < 500; i++) {
  const el = document.createElement('div');
  el.className = 'item';
  container.appendChild(el);
}
window.__runPass = () => {
  const items = container.children;
  /*@variant*/
};`,
  },
  variants: {
    treatment: {
      label: 'Interleaved writes and offsetHeight reads',
      js: `
let total = 0;
for (let i = 0; i < items.length; i++) {
  items[i].style.width = (100 + (i % 50)) + 'px';
  total += items[i].offsetHeight;
}
return total;`,
    },
    control: {
      label: 'Batched writes before offsetHeight reads',
      js: `
let total = 0;
for (let i = 0; i < items.length; i++) {
  items[i].style.width = (100 + (i % 50)) + 'px';
}
for (let i = 0; i < items.length; i++) {
  total += items[i].offsetHeight;
}
return total;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'total += items[i].offsetHeight;',
  },
  measured: { repeat: 15, metric: 'durationMs', minRatio: 1.5 },
  observe: async (ctx) => {
    await ctx.settle();
    const fn = (ctx.win as unknown as { __runPass: () => number }).__runPass;
    const t0 = ctx.win.performance.now();
    let acc = 0;
    for (let r = 0; r < 2; r++) {
      acc += fn();
    }
    const durationMs = ctx.win.performance.now() - t0;
    return acc >= 0 ? durationMs : 0;
  },
  expect: {
    'forced-reflow-costs-more': { treatment: null, control: null },
  },
  viewport: { width: 800, height: 600 },
});
