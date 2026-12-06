import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'layout-thrashing-interleaved-vs-batched',
  title: 'Interleaved style writes and rect reads vs batched passes',
  question:
    'Does interleaving style.width writes with getBoundingClientRect().width reads take significantly longer than batching writes before reads?',
  kind: 'measured',
  fixture: {
    html: '<div id="container"></div>',
    css: `
#container { display: flex; flex-wrap: wrap; gap: 2px; width: 600px; }
.item { width: 80px; height: 12px; }`,
    js: `
const container = document.getElementById('container');
window.__build = (count) => {
  if (container.childElementCount !== count) {
    container.textContent = '';
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'item';
      container.appendChild(el);
    }
  }
};
window.__runPass = (passIndex) => {
  const items = container.children;
  /*@variant*/
};`,
  },
  params: {
    itemCount: {
      kind: 'range',
      label: 'Items in Loop',
      min: 200,
      max: 600,
      step: 100,
      default: 400,
    },
  },
  variants: {
    treatment: {
      label: 'Interleaved style.width writes and getBoundingClientRect() reads',
      js: `
let total = 0;
for (let i = 0; i < items.length; i++) {
  items[i].style.width = (80 + ((i + passIndex) % 40)) + 'px';
  total += items[i].getBoundingClientRect().width;
}
return total;`,
    },
    control: {
      label: 'Batched style.width writes before getBoundingClientRect() reads',
      js: `
let total = 0;
for (let i = 0; i < items.length; i++) {
  items[i].style.width = (80 + ((i + passIndex) % 40)) + 'px';
}
for (let i = 0; i < items.length; i++) {
  total += items[i].getBoundingClientRect().width;
}
return total;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'total += items[i].getBoundingClientRect().width;',
  },
  measured: { repeat: 15, metric: 'durationMs', minRatio: 1.5 },
  observe: async (ctx) => {
    await ctx.settle();
    const count = typeof ctx.params.itemCount === 'number' ? ctx.params.itemCount : 400;
    const w = ctx.win as unknown as {
      __build: (n: number) => void;
      __runPass: (p: number) => number;
    };
    w.__build(count);
    await ctx.settle();
    const t0 = ctx.win.performance.now();
    let acc = 0;
    for (let r = 0; r < 2; r++) {
      acc += w.__runPass(r);
    }
    const durationMs = ctx.win.performance.now() - t0;
    return acc >= 0 ? durationMs : 0;
  },
  expect: {
    'interleaved-slower-than-batched': {
      params: { itemCount: 400 },
      treatment: null,
      control: null,
    },
  },
  viewport: { width: 800, height: 600 },
});
