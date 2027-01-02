import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'flow-root-margin-collapse-prevention',
  title: 'display: flow-root prevents margin collapse',
  question: 'Does display: flow-root establish a block formatting context that prevents the first child\'s margin-top from collapsing outside the parent?',
  kind: 'fixture',
  fixture: {
    html: `<div id="wrapper"><div id="container"><div id="child">Child with top margin</div></div></div>`,
    css: `
* { box-sizing: border-box; margin: 0; padding: 0; }
#wrapper { position: relative; padding-top: 10px; background: #e2e8f0; }
#container { background: #93c5fd; }
#child { margin-top: 30px; height: 50px; background: #3b82f6; }
`,
  },
  variants: {
    treatment: {
      label: 'Parent has display: flow-root',
      css: `#container { display: flow-root; }`,
    },
    control: {
      label: 'Parent has default display: block',
      css: `#container { display: block; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'display: flow-root;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const container = ctx.doc.getElementById('container');
    const child = ctx.doc.getElementById('child');
    if (!container || !child) throw new Error('Elements missing');
    const containerRect = container.getBoundingClientRect();
    const childRect = child.getBoundingClientRect();
    const marginCollapsedThrough = Math.round(childRect.top) === Math.round(containerRect.top);
    const childOffsetFromContainer = Math.round(childRect.top - containerRect.top);
    return {
      marginCollapsedThrough,
      childOffsetFromContainer,
    };
  },
  expect: {
    'margin-collapse-prevented': {
      treatment: {
        marginCollapsedThrough: false,
        childOffsetFromContainer: 30,
      },
      control: {
        marginCollapsedThrough: true,
        childOffsetFromContainer: 0,
      },
    },
  },
  viewport: { width: 600, height: 400 },
});
