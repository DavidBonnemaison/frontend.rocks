import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-contain-layout-fixed-cb',
  title: 'contain: layout traps position: fixed descendants inside container',
  question:
    'Does contain: layout establish a containing block for position: fixed descendants so they align to the container instead of viewport (0, 0)?',
  kind: 'fixture',
  fixture: {
    html: `<div class="spacer"></div>
<div id="container" class="container"><div id="fixed" class="fixed">Fixed child</div></div>`,
    css: `
body { margin: 0; }
.spacer { height: 60px; }
.container { margin-left: 80px; width: 280px; height: 120px; background: #e2e8f0; }
.fixed { position: fixed; top: 0; left: 0; width: 100px; height: 32px; background: #38bdf8; }`,
  },
  variants: {
    treatment: {
      label: 'Container declares contain: layout',
      css: `.container { contain: layout; }`,
    },
    control: {
      label: 'Container declares contain: none',
      css: `.container { contain: none; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'contain: layout;',
  },
  observe: (ctx) => {
    const container = ctx.doc.getElementById('container');
    const fixed = ctx.doc.getElementById('fixed');
    if (!container || !fixed) throw new Error('missing fixture elements');
    const cr = container.getBoundingClientRect();
    const fr = fixed.getBoundingClientRect();
    return {
      containerTop: Math.round(cr.top),
      containerLeft: Math.round(cr.left),
      fixedTop: Math.round(fr.top),
      fixedLeft: Math.round(fr.left),
      alignedToContainer: Math.abs(fr.top - cr.top) < 2 && Math.abs(fr.left - cr.left) < 2,
    };
  },
  expect: {
    'layout-traps-fixed-descendant': {
      treatment: {
        containerTop: 60,
        containerLeft: 80,
        fixedTop: 60,
        fixedLeft: 80,
        alignedToContainer: true,
      },
      control: {
        containerTop: 60,
        containerLeft: 80,
        fixedTop: 0,
        fixedLeft: 0,
        alignedToContainer: false,
      },
    },
  },
  viewport: { width: 640, height: 280 },
});
