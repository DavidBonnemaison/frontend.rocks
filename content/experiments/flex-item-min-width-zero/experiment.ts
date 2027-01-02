import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'flex-item-min-width-zero',
  title: 'min-width: 0 allows flex item to shrink below content size',
  question: 'Does applying min-width: 0 to a flex item allow its width to shrink below its child\'s min-content size?',
  kind: 'fixture',
  fixture: {
    html: `<div class="container"><div class="item"><div class="child">SuperLongUnbreakableWordThatExceedsContainerSize</div></div></div>`,
    css: `
.container {
  display: flex;
  width: var(--container-width, 200px);
  box-sizing: border-box;
  overflow: hidden;
  background: #f1f5f9;
}
.item {
  flex: 1 1 0px;
  box-sizing: border-box;
  background: #cbd5e1;
}
.child {
  width: 400px;
  white-space: nowrap;
}`,
  },
  params: {
    containerWidth: {
      kind: 'range',
      label: 'Container Width',
      min: 150,
      max: 300,
      step: 10,
      default: 200,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'With min-width: 0',
      css: `.item { min-width: 0; }`,
    },
    control: {
      label: 'Default min-width: auto',
      css: `.item { min-width: auto; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'min-width: 0;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const item = ctx.doc.querySelector('.item');
    const container = ctx.doc.querySelector('.container');
    if (!item || !container) throw new Error('Missing fixture elements');

    const itemRect = item.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    return {
      itemWidth: Math.round(itemRect.width),
      containerWidth: Math.round(containerRect.width),
      shrunkToContainer: Math.round(itemRect.width) <= Math.round(containerRect.width),
    };
  },
  expect: {
    'shrinks-below-min-content': {
      params: { containerWidth: 200 },
      treatment: {
        itemWidth: 200,
        containerWidth: 200,
        shrunkToContainer: true,
      },
      control: {
        itemWidth: 400,
        containerWidth: 200,
        shrunkToContainer: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
