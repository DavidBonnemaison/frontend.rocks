import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-container-query-size-collapse',
  title: 'container-type: size collapses an unsized block container height to 0px',
  question:
    'Does container-type: size collapse an unsized block container with an 80px child to 0px height, whereas container-type: inline-size preserves the 80px height?',
  kind: 'fixture',
  fixture: {
    html: `<div id="container"><div id="child"></div></div>`,
    css: `
body { margin: 0; }
#container { width: 320px; }
#child { height: 80px; background: #3b82f6; }`,
  },
  variants: {
    treatment: {
      label: 'Container declares container-type: size',
      css: `#container { container-type: size; }`,
    },
    control: {
      label: 'Container declares container-type: inline-size',
      css: `#container { container-type: inline-size; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'container-type: size;',
  },
  observe: (ctx) => {
    const container = ctx.doc.getElementById('container');
    const child = ctx.doc.getElementById('child');
    if (!container || !child) throw new Error('missing fixture elements');
    const cRect = container.getBoundingClientRect();
    const chRect = child.getBoundingClientRect();
    return {
      containerWidth: Math.round(cRect.width),
      containerHeight: Math.round(cRect.height),
      childHeight: Math.round(chRect.height),
    };
  },
  expect: {
    'size-collapses-unsized-height': {
      treatment: {
        containerWidth: 320,
        containerHeight: 0,
        childHeight: 80,
      },
      control: {
        containerWidth: 320,
        containerHeight: 80,
        childHeight: 80,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
