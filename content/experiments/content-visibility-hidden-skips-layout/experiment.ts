import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'content-visibility-hidden-skips-layout',
  title: 'content-visibility: hidden collapses layout height while keeping DOM',
  question:
    'Does content-visibility: hidden collapse an unsized container to 0px and shift its sibling up while keeping child DOM nodes intact?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><div id="target"><div id="child">Skipped subtree</div></div><div id="sibling">Next</div></div>',
    css: 'body { margin: 0; } #stage { width: 320px; } #target { width: 320px; } #child { width: 320px; height: 120px; background: #38bdf8; } #sibling { width: 320px; height: 40px; background: #10b981; }',
  },
  variants: {
    treatment: {
      label: 'Apply content-visibility: hidden to container',
      css: '#target { content-visibility: hidden; }',
    },
    control: {
      label: 'Keep default content-visibility: visible',
      css: '#target { content-visibility: visible; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'content-visibility: hidden;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const target = ctx.doc.getElementById('target');
    const child = ctx.doc.getElementById('child');
    const sibling = ctx.doc.getElementById('sibling');
    if (!target || !child || !sibling) throw new Error('missing fixture nodes');
    const targetRect = target.getBoundingClientRect();
    const siblingRect = sibling.getBoundingClientRect();
    return {
      targetHeight: Math.round(targetRect.height),
      siblingTop: Math.round(siblingRect.top),
      childCount: target.children.length,
      childText: child.textContent,
      computedContentVisibility: ctx.win.getComputedStyle(target).contentVisibility,
    };
  },
  expect: {
    'hidden-skips-layout-keeps-dom': {
      treatment: {
        targetHeight: 0,
        siblingTop: 0,
        childCount: 1,
        childText: 'Skipped subtree',
        computedContentVisibility: 'hidden',
      },
      control: {
        targetHeight: 120,
        siblingTop: 120,
        childCount: 1,
        childText: 'Skipped subtree',
        computedContentVisibility: 'visible',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
