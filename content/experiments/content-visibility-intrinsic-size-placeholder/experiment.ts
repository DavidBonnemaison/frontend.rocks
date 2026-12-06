import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'content-visibility-intrinsic-size-placeholder',
  title: 'contain-intrinsic-size reserves height for hidden subtrees',
  question:
    'Does contain-intrinsic-size reserve placeholder height on a content-visibility: hidden container whose children are skipped?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><div id="target"><div id="child">Skipped subtree</div></div><div id="sibling">Next</div></div>',
    css: 'body { margin: 0; } #stage { width: 320px; } #target { width: 320px; content-visibility: hidden; } #child { width: 320px; height: 120px; background: #38bdf8; } #sibling { width: 320px; height: 40px; background: #10b981; }',
  },
  variants: {
    treatment: {
      label: 'Set contain-intrinsic-size: 240px on hidden box',
      css: '#target { contain-intrinsic-size: 240px; }',
    },
    control: {
      label: 'Set contain-intrinsic-size: none on hidden box',
      css: '#target { contain-intrinsic-size: none; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'contain-intrinsic-size: 240px;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const target = ctx.doc.getElementById('target');
    const sibling = ctx.doc.getElementById('sibling');
    if (!target || !sibling) throw new Error('missing fixture nodes');
    const targetRect = target.getBoundingClientRect();
    const siblingRect = sibling.getBoundingClientRect();
    return {
      targetWidth: Math.round(targetRect.width),
      targetHeight: Math.round(targetRect.height),
      siblingTop: Math.round(siblingRect.top),
      childCount: target.children.length,
      computedContentVisibility: ctx.win.getComputedStyle(target).contentVisibility,
    };
  },
  expect: {
    'intrinsic-size-reserves-height': {
      treatment: {
        targetWidth: 320,
        targetHeight: 240,
        siblingTop: 240,
        childCount: 1,
        computedContentVisibility: 'hidden',
      },
      control: {
        targetWidth: 320,
        targetHeight: 0,
        siblingTop: 0,
        childCount: 1,
        computedContentVisibility: 'hidden',
      },
    },
  },
  viewport: { width: 640, height: 360 },
});
