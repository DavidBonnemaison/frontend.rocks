import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'flow-root-contains-floats',
  title: 'display: flow-root encompasses floated descendants',
  question: 'Does a container with display: flow-root establish a new block formatting context that encompasses its floated child height?',
  kind: 'fixture',
  fixture: {
    html: '<div id="container" class="container"><div class="floated">Floated child</div></div>',
    css: `
* { box-sizing: border-box; margin: 0; padding: 0; }
.container {
  border: 2px solid #334155;
  background: #f1f5f9;
}
.floated {
  float: left;
  width: 100px;
  height: var(--childHeight, 120px);
  background: #3b82f6;
}
`,
  },
  params: {
    childHeight: {
      kind: 'range',
      label: 'Child height',
      min: 60,
      max: 200,
      step: 20,
      default: 120,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Container with display: flow-root',
      css: '.container { display: flow-root; }',
    },
    control: {
      label: 'Container with display: block',
      css: '.container { display: block; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'display: flow-root;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const container = ctx.doc.getElementById('container');
    if (!container) throw new Error('missing #container');
    const rect = container.getBoundingClientRect();
    // Border is 2px top + 2px bottom = 4px
    return {
      height: Math.round(rect.height),
    };
  },
  expect: {
    'height-at-120': {
      params: { childHeight: 120 },
      treatment: { height: 124 },
      control: { height: 4 },
    },
    'height-at-80': {
      params: { childHeight: 80 },
      treatment: { height: 84 },
      control: { height: 4 },
    },
  },
  viewport: { width: 800, height: 600 },
});
