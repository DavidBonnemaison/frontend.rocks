import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-contain-size-intrinsic-collapse',
  title: 'contain: size collapses an unsized container to 0px vs contain: content',
  question:
    'Does contain: size collapse an unsized block container with a 120px child to 0px height, whereas contain: content preserves the 120px height?',
  kind: 'fixture',
  fixture: {
    html: `<div id="container"><div id="child"></div></div>`,
    css: `
body { margin: 0; }
#container { width: 320px; }
#child { height: 120px; background: #3b82f6; }`,
  },
  variants: {
    treatment: {
      label: 'Container declares contain: size',
      css: `#container { contain: size; }`,
    },
    control: {
      label: 'Container declares contain: content',
      css: `#container { contain: content; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'contain: size;',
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
        childHeight: 120,
      },
      control: {
        containerWidth: 320,
        containerHeight: 120,
        childHeight: 120,
      },
    },
  },
  viewport: { width: 640, height: 280 },
});
