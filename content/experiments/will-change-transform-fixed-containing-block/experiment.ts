import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'will-change-transform-fixed-containing-block',
  title: 'will-change: transform traps position: fixed descendants',
  question: 'Does will-change: transform on an ancestor establish a containing block for position: fixed descendants?',
  kind: 'fixture',
  fixture: {
    html: `<div class="spacer"></div>
<section id="parent" class="parent"><div id="fixed" class="fixed">Fixed child</div></section>`,
    css: `
body { margin: 0; }
.spacer { height: var(--offset); }
.parent { position: relative; margin-left: var(--offset); width: 300px; height: 120px; background: #e2e8f0; }
.fixed { position: fixed; top: 0; left: 0; width: 120px; height: 32px; background: #38bdf8; }`,
  },
  params: {
    offset: {
      kind: 'range',
      label: 'Ancestor Offset',
      min: 40,
      max: 160,
      step: 40,
      default: 80,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Parent declares will-change: transform',
      css: '.parent { will-change: transform; }',
    },
    control: {
      label: 'Parent declares will-change: auto',
      css: '.parent { will-change: auto; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'will-change: transform;',
  },
  observe: (ctx) => {
    const parent = ctx.doc.getElementById('parent');
    const fixed = ctx.doc.getElementById('fixed');
    if (!parent || !fixed) throw new Error('missing elements');
    const pr = parent.getBoundingClientRect();
    const fr = fixed.getBoundingClientRect();
    return {
      fixedTop: Math.round(fr.top),
      fixedLeft: Math.round(fr.left),
      anchoredToParent: Math.abs(fr.top - pr.top) < 2 && Math.abs(fr.left - pr.left) < 2,
    };
  },
  expect: {
    'traps-fixed-at-80': {
      params: { offset: 80 },
      treatment: {
        fixedTop: 80,
        fixedLeft: 80,
        anchoredToParent: true,
      },
      control: {
        fixedTop: 0,
        fixedLeft: 0,
        anchoredToParent: false,
      },
    },
    'traps-fixed-at-120': {
      params: { offset: 120 },
      treatment: {
        fixedTop: 120,
        fixedLeft: 120,
        anchoredToParent: true,
      },
      control: {
        fixedTop: 0,
        fixedLeft: 0,
        anchoredToParent: false,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
