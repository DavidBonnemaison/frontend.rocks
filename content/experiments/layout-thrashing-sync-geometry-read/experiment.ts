import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'layout-thrashing-sync-geometry-read',
  title: 'Synchronous geometry read reflects style write before next frame',
  question:
    'Does reading offsetHeight immediately after setting style.height return the new layout height before the next animation frame?',
  kind: 'fixture',
  fixture: {
    html: '<div id="box"></div>',
    css: 'body { margin: 0; padding: 0; } #box { width: 100px; height: 20px; box-sizing: border-box; }',
    js: `
const box = document.getElementById('box');
window.__measure = (targetHeight) => {
  box.style.height = '';
  const before = box.offsetHeight;
  /*@variant*/
};`,
  },
  params: {
    targetHeight: {
      kind: 'range',
      label: 'Target Height',
      min: 40,
      max: 160,
      step: 40,
      default: 120,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Mutate style.height then read synchronously',
      js: `
box.style.height = targetHeight + 'px';
const syncHeight = box.offsetHeight;
const syncRectHeight = Math.round(box.getBoundingClientRect().height);
return { before, syncHeight, syncRectHeight };`,
    },
    control: {
      label: 'Defer style.height mutation to requestAnimationFrame',
      js: `
const syncHeight = box.offsetHeight;
const syncRectHeight = Math.round(box.getBoundingClientRect().height);
requestAnimationFrame(() => {
  box.style.height = targetHeight + 'px';
});
return { before, syncHeight, syncRectHeight };`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "box.style.height = targetHeight + 'px';",
  },
  observe: async (ctx) => {
    await ctx.settle();
    const targetHeight = typeof ctx.params.targetHeight === 'number' ? ctx.params.targetHeight : 120;
    const fn = (
      ctx.win as unknown as {
        __measure: (h: number) => {
          before: number;
          syncHeight: number;
          syncRectHeight: number;
        };
      }
    ).__measure;
    return fn(targetHeight);
  },
  expect: {
    'sync-read-120': {
      params: { targetHeight: 120 },
      treatment: { before: 20, syncHeight: 120, syncRectHeight: 120 },
      control: { before: 20, syncHeight: 20, syncRectHeight: 20 },
    },
    'sync-read-160': {
      params: { targetHeight: 160 },
      treatment: { before: 20, syncHeight: 160, syncRectHeight: 160 },
      control: { before: 20, syncHeight: 20, syncRectHeight: 20 },
    },
  },
  viewport: { width: 800, height: 600 },
});
