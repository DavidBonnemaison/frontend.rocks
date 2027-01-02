import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'has-pseudo-dynamic-invalidation',
  title: ':has() pseudo-class responds dynamically to descendant mutations',
  question: 'Does dynamically appending a matching descendant update the computed styles of an ancestor matching :has()?',
  kind: 'fixture',
  fixture: {
    html: `<div id="parent" class="container"><span id="placeholder">Item</span></div>`,
    css: `
      #parent {
        background-color: rgb(255, 255, 255);
        color: rgb(0, 0, 0);
      }
    `,
    js: `
      window.__triggerAppend = () => {
        const parent = document.getElementById('parent');
        const child = document.createElement('div');
        child.className = 'active';
        child.textContent = 'Active Child';
        parent.appendChild(child);
      };
    `,
  },
  variants: {
    treatment: {
      label: 'With :has(.active) rule',
      css: `
        #parent:has(.active) {
          background-color: rgb(255, 0, 0);
        }
      `,
    },
    control: {
      label: 'Without :has(.active) rule',
      css: `
        /* No :has rule declared */
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'background-color: rgb(255, 0, 0);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const parent = ctx.doc.getElementById('parent');
    if (!parent) throw new Error('missing #parent');

    const beforeBg = ctx.win.getComputedStyle(parent).backgroundColor;
    const trigger = (ctx.win as unknown as { __triggerAppend: () => void }).__triggerAppend;
    trigger();
    await ctx.settle();
    const afterBg = ctx.win.getComputedStyle(parent).backgroundColor;

    return {
      before: beforeBg,
      after: afterBg,
    };
  },
  expect: {
    'parent-has-updates-on-mutation': {
      treatment: {
        before: 'rgb(255, 255, 255)',
        after: 'rgb(255, 0, 0)',
      },
      control: {
        before: 'rgb(255, 255, 255)',
        after: 'rgb(255, 255, 255)',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
