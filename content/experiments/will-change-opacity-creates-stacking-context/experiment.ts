import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'will-change-opacity-creates-stacking-context',
  title: 'will-change: opacity creates a stacking context',
  question: 'Does will-change: opacity on a parent trap a z-index: 9999 child behind a z-index: 10 header even when opacity is 1?',
  kind: 'fixture',
  fixture: {
    html: `<header id="header" class="header">Header (z-index: 10)</header>
<section id="parent" class="parent"><div id="tooltip" class="tooltip">Tooltip (z-index: 9999)</div></section>`,
    css: `
body { margin: 0; font-family: sans-serif; }
.header { position: relative; z-index: 10; height: 60px; background: #c7d2fe; }
.parent { opacity: 1; }
.tooltip { position: relative; z-index: 9999; margin-top: -40px; height: 40px; width: 240px; background: #fca5a5; }`,
  },
  variants: {
    treatment: {
      label: 'Parent declares will-change: opacity',
      css: '.parent { will-change: opacity; }',
    },
    control: {
      label: 'Parent declares will-change: auto',
      css: '.parent { will-change: auto; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'will-change: opacity;',
  },
  observe: (ctx) => {
    const parent = ctx.doc.getElementById('parent');
    if (!parent) throw new Error('missing #parent');
    const style = ctx.win.getComputedStyle(parent);
    const hit = ctx.doc.elementFromPoint(100, 40);
    return {
      parentOpacity: Number(style.opacity),
      topHitId: hit ? hit.id : null,
      trapsChildBehindHeader: hit ? hit.id === 'header' : false,
    };
  },
  expect: {
    'opacity-hint-traps-z-index': {
      treatment: {
        parentOpacity: 1,
        topHitId: 'header',
        trapsChildBehindHeader: true,
      },
      control: {
        parentOpacity: 1,
        topHitId: 'tooltip',
        trapsChildBehindHeader: false,
      },
    },
  },
  viewport: { width: 800, height: 320 },
});
