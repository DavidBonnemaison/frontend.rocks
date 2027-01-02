import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'where-selector-zero-specificity',
  title: ':where() strips specificity down to 0-0-0',
  question: 'Does #target beat a type selector p while :where(#target) loses to p even when declared later?',
  kind: 'fixture',
  fixture: {
    html: `<p id="target">Testing :where() specificity</p>`,
    css: `
p {
  color: rgb(255, 0, 0);
}
/*@variant*/
`,
  },
  variants: {
    treatment: {
      label: 'Standard #target selector (1-0-0)',
      css: `#target { color: rgb(0, 0, 255); }`,
    },
    control: {
      label: ':where(#target) selector (0-0-0)',
      css: `:where(#target) { color: rgb(0, 0, 255); }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `#target { color: rgb(0, 0, 255); }`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const el = ctx.doc.getElementById('target');
    if (!el) throw new Error('missing #target');
    return { color: ctx.win.getComputedStyle(el).color };
  },
  expect: {
    'where-loses-to-type-selector': {
      treatment: { color: 'rgb(0, 0, 255)' },
      control: { color: 'rgb(255, 0, 0)' },
    },
  },
  viewport: { width: 640, height: 320 },
});
