import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'selector-specificity-overrides-source-order',
  title: 'Higher specificity overrides later source-order rule',
  question: 'Does an earlier ID selector rule override a later class selector rule on the same element?',
  kind: 'fixture',
  fixture: {
    html: '<div id="target" class="box">Target Element</div>',
    css: `
      .box {
        padding: 16px;
        font-size: var(--font-size);
      }
    `,
  },
  params: {
    fontSize: {
      kind: 'range',
      label: 'Font Size',
      min: 12,
      max: 32,
      step: 2,
      default: 16,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'ID selector declared before Class selector',
      css: `
        #target { color: rgb(255, 0, 0); }
        .box { color: rgb(0, 0, 255); }
      `,
    },
    control: {
      label: 'Both rules share equal specificity (class vs class)',
      css: `
        .box-earlier { color: rgb(255, 0, 0); }
        .box { color: rgb(0, 0, 255); }
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '#target { color: rgb(255, 0, 0); }',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const el = ctx.doc.getElementById('target');
    if (!el) throw new Error('missing #target');
    const style = ctx.win.getComputedStyle(el);
    return {
      color: style.color,
    };
  },
  expect: {
    'earlier-id-wins-over-later-class': {
      params: { fontSize: 16 },
      treatment: { color: 'rgb(255, 0, 0)' },
      control: { color: 'rgb(0, 0, 255)' },
    },
  },
  viewport: { width: 640, height: 320 },
});
