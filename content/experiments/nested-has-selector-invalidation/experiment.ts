import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'nested-has-selector-invalidation',
  title: 'Nested :has() selectors are invalid and do not apply styles',
  question: 'Does a CSS rule containing a nested :has() selector get dropped as invalid rather than applying its styles?',
  kind: 'fixture',
  fixture: {
    html: `<div id="target" class="parent"><div class="child"><span>Leaf</span></div></div>`,
    css: `
      .parent { background-color: rgb(255, 255, 255); }
    `,
  },
  variants: {
    treatment: {
      label: 'Rule using nested :has() selector',
      css: `
        .parent:has(.child:has(span)) {
          background-color: rgb(255, 0, 0);
        }
      `,
    },
    control: {
      label: 'Rule using valid single :has() selector',
      css: `
        .parent:has(.child span) {
          background-color: rgb(255, 0, 0);
        }
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: ':has(span)',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const target = ctx.doc.getElementById('target');
    if (!target) throw new Error('missing #target');
    const bg = ctx.win.getComputedStyle(target).backgroundColor;
    return { backgroundColor: bg };
  },
  expect: {
    'nested-has-invalid-treatment': {
      treatment: { backgroundColor: 'rgb(255, 255, 255)' },
      control: { backgroundColor: 'rgb(255, 0, 0)' },
    },
  },
  viewport: { width: 800, height: 600 },
});
