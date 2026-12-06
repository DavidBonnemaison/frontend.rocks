import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'render-tree-display-none-vs-visibility-hidden',
  title: 'display: none removes box from layout while visibility: hidden keeps it',
  question:
    'Does display: none collapse box geometry and shift the following sibling up while visibility: hidden preserves layout space?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stack"><div id="target">Box</div><div id="sibling">Next</div></div>',
    css: '#stack { width: 200px; } #target { width: 200px; height: var(--boxHeight); background: #3b82f6; } #sibling { width: 200px; height: 40px; background: #10b981; }',
    js: `
window.__measureLayout = () => {
  const target = document.getElementById('target');
  const sibling = document.getElementById('sibling');
  const targetRect = target.getBoundingClientRect();
  const siblingRect = sibling.getBoundingClientRect();
  return {
    targetHeight: Math.round(targetRect.height),
    targetClientRects: target.getClientRects().length,
    siblingTop: Math.round(siblingRect.top),
    siblingVisible: getComputedStyle(sibling).visibility === 'visible',
  };
};
`,
  },
  params: {
    boxHeight: {
      kind: 'range',
      label: 'Target Box Height',
      min: 40,
      max: 120,
      step: 20,
      default: 60,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Apply display: none to target element',
      css: '#target { display: none; }',
    },
    control: {
      label: 'Apply visibility: hidden to target element',
      css: '#target { visibility: hidden; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'display: none;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const measure = (
      ctx.win as unknown as {
        __measureLayout: () => {
          targetHeight: number;
          targetClientRects: number;
          siblingTop: number;
          siblingVisible: boolean;
        };
      }
    ).__measureLayout;
    return measure();
  },
  expect: {
    'box-height-60': {
      params: { boxHeight: 60 },
      treatment: {
        targetHeight: 0,
        targetClientRects: 0,
        siblingTop: 0,
        siblingVisible: true,
      },
      control: {
        targetHeight: 60,
        targetClientRects: 1,
        siblingTop: 60,
        siblingVisible: true,
      },
    },
    'box-height-100': {
      params: { boxHeight: 100 },
      treatment: {
        targetHeight: 0,
        targetClientRects: 0,
        siblingTop: 0,
        siblingVisible: true,
      },
      control: {
        targetHeight: 100,
        targetClientRects: 1,
        siblingTop: 100,
        siblingVisible: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
