import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-stacking-context-zindex-isolation',
  title: 'Parent z-index: 1 traps a high z-index child behind a z-index: 2 sibling',
  question: 'Does a positioned parent with z-index: 1 trap a child with z-index: 100 or 9999 behind a sibling with z-index: 2?',
  kind: 'fixture',
  fixture: {
    html: `<section id="parent" class="parent"><div id="child" class="child">Child (high z-index)</div></section>
<div id="sibling" class="sibling">Sibling (z-index: 2)</div>`,
    css: `
body { margin: 0; font-family: sans-serif; }
.parent { position: relative; width: 240px; height: 80px; background: #e2e8f0; }
.child { position: relative; z-index: var(--childZ); width: 200px; height: 80px; background: #fca5a5; }
.sibling { position: relative; z-index: 2; margin-top: -60px; width: 240px; height: 60px; background: #93c5fd; }`,
  },
  params: {
    childZ: {
      kind: 'range',
      label: 'Child z-index',
      min: 3,
      max: 9999,
      step: 1,
      default: 9999,
    },
  },
  variants: {
    treatment: {
      label: 'Parent sets z-index: 1',
      css: '.parent { z-index: 1; }',
    },
    control: {
      label: 'Parent sets z-index: auto',
      css: '.parent { z-index: auto; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'z-index: 1;',
  },
  observe: (ctx) => {
    const parent = ctx.doc.getElementById('parent');
    const child = ctx.doc.getElementById('child');
    if (!parent || !child) throw new Error('missing elements');
    const hit = ctx.doc.elementFromPoint(100, 40);
    return {
      parentZIndex: ctx.win.getComputedStyle(parent).zIndex,
      childZIndex: Number(ctx.win.getComputedStyle(child).zIndex),
      topHitId: hit ? hit.id : null,
      childTrappedBehindSibling: hit ? hit.id === 'sibling' : false,
    };
  },
  expect: {
    'traps-child-z-100': {
      params: { childZ: 100 },
      treatment: {
        parentZIndex: '1',
        childZIndex: 100,
        topHitId: 'sibling',
        childTrappedBehindSibling: true,
      },
      control: {
        parentZIndex: 'auto',
        childZIndex: 100,
        topHitId: 'child',
        childTrappedBehindSibling: false,
      },
    },
    'traps-child-z-9999': {
      params: { childZ: 9999 },
      treatment: {
        parentZIndex: '1',
        childZIndex: 9999,
        topHitId: 'sibling',
        childTrappedBehindSibling: true,
      },
      control: {
        parentZIndex: 'auto',
        childZIndex: 9999,
        topHitId: 'child',
        childTrappedBehindSibling: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
