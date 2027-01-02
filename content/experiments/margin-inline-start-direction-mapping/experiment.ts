import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'margin-inline-start-direction-mapping',
  title: 'margin-inline-start physical mapping by direction',
  question: 'Does margin-inline-start resolve to margin-left in LTR and margin-right in RTL in horizontal-tb mode?',
  kind: 'fixture',
  fixture: {
    html: `
      <div id="ltr-box" class="box" dir="ltr">LTR</div>
      <div id="rtl-box" class="box" dir="rtl">RTL</div>
    `,
    css: `
      .box {
        writing-mode: horizontal-tb;
        margin: 0;
        width: 100px;
        height: 40px;
      }
    `,
  },
  params: {
    marginSize: {
      kind: 'range',
      label: 'Inline start margin',
      min: 10,
      max: 60,
      step: 2,
      default: 24,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'With margin-inline-start',
      css: `.box { margin-inline-start: var(--marginSize, 24px); }`,
    },
    control: {
      label: 'Without margin-inline-start',
      css: `.box { /* no inline-start margin */ }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'margin-inline-start: var(--marginSize, 24px);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const ltrEl = ctx.doc.getElementById('ltr-box');
    const rtlEl = ctx.doc.getElementById('rtl-box');
    if (!ltrEl || !rtlEl) throw new Error('Missing test elements');

    const ltrStyle = ctx.win.getComputedStyle(ltrEl);
    const rtlStyle = ctx.win.getComputedStyle(rtlEl);

    return {
      ltrLeft: ltrStyle.marginLeft,
      ltrRight: ltrStyle.marginRight,
      rtlLeft: rtlStyle.marginLeft,
      rtlRight: rtlStyle.marginRight,
    };
  },
  expect: {
    'resolves-to-direction-dependent-margins': {
      params: { marginSize: 24 },
      treatment: {
        ltrLeft: '24px',
        ltrRight: '0px',
        rtlLeft: '0px',
        rtlRight: '24px',
      },
      control: {
        ltrLeft: '0px',
        ltrRight: '0px',
        rtlLeft: '0px',
        rtlRight: '0px',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
