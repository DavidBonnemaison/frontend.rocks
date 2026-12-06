import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-stacking-context-isolation-isolate',
  title: 'isolation: isolate creates a stacking context without position or z-index',
  question: 'Does isolation: isolate on a static parent with z-index: auto trap a z-index: 50 child behind a z-index: 1 sibling?',
  kind: 'fixture',
  fixture: {
    html: `<section id="parent" class="parent"><div id="child" class="child">Child (z-index: 50)</div></section>
<div id="sibling" class="sibling">Sibling (z-index: 1)</div>`,
    css: `
body { margin: 0; font-family: sans-serif; }
.parent { width: 240px; height: 80px; background: #e2e8f0; }
.child { position: relative; z-index: 50; width: 200px; height: 80px; background: #fca5a5; }
.sibling { position: relative; z-index: 1; margin-top: -60px; width: 240px; height: 60px; background: #93c5fd; }`,
  },
  variants: {
    treatment: {
      label: 'Parent declares isolation: isolate',
      css: '.parent { isolation: isolate; }',
    },
    control: {
      label: 'Parent declares isolation: auto',
      css: '.parent { isolation: auto; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'isolation: isolate;',
  },
  observe: (ctx) => {
    const parent = ctx.doc.getElementById('parent');
    if (!parent) throw new Error('missing #parent');
    const style = ctx.win.getComputedStyle(parent);
    const hit = ctx.doc.elementFromPoint(100, 40);
    return {
      parentPosition: style.position,
      parentZIndex: style.zIndex,
      parentIsolation: style.isolation,
      topHitId: hit ? hit.id : null,
      trapsChildBehindSibling: hit ? hit.id === 'sibling' : false,
    };
  },
  expect: {
    'isolation-traps-child-z-50': {
      treatment: {
        parentPosition: 'static',
        parentZIndex: 'auto',
        parentIsolation: 'isolate',
        topHitId: 'sibling',
        trapsChildBehindSibling: true,
      },
      control: {
        parentPosition: 'static',
        parentZIndex: 'auto',
        parentIsolation: 'auto',
        topHitId: 'child',
        trapsChildBehindSibling: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
