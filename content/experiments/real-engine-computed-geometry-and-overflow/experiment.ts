import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'real-engine-computed-geometry-and-overflow',
  title: 'Rendered boxes resolve used width, rect, and scrollWidth > clientWidth',
  question:
    'Does a rendered box resolve used width, bounding rect, and scrollWidth > clientWidth, unlike display: none?',
  kind: 'fixture',
  fixture: {
    html: `<div id="wrapper"><div id="box"><div id="child"></div></div></div>`,
    css: `
body { margin: 0; }
#wrapper { width: var(--boxWidth); }
#box { display: none; overflow: hidden; }
#child { width: 320px; height: 24px; }`,
  },
  params: {
    boxWidth: {
      kind: 'range',
      label: 'Container Box Width',
      min: 160,
      max: 400,
      step: 80,
      default: 160,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Rendered block box (display: block)',
      css: `#box { display: block; }`,
    },
    control: {
      label: 'Unrendered element (display: none)',
      css: `#box { display: none; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'display: block;',
  },
  observe: (ctx) => {
    const box = ctx.doc.getElementById('box');
    if (!box) throw new Error('missing #box');
    const rect = box.getBoundingClientRect();
    const computedWidth = ctx.win.getComputedStyle(box).width;
    return {
      rectWidth: Math.round(rect.width),
      computedWidth,
      clientWidth: box.clientWidth,
      scrollWidth: box.scrollWidth,
      overflows: box.scrollWidth > box.clientWidth,
    };
  },
  expect: {
    'overflowing-160': {
      params: { boxWidth: 160 },
      treatment: {
        rectWidth: 160,
        computedWidth: '160px',
        clientWidth: 160,
        scrollWidth: 320,
        overflows: true,
      },
      control: {
        rectWidth: 0,
        computedWidth: 'auto',
        clientWidth: 0,
        scrollWidth: 0,
        overflows: false,
      },
    },
    'fitting-400': {
      params: { boxWidth: 400 },
      treatment: {
        rectWidth: 400,
        computedWidth: '400px',
        clientWidth: 400,
        scrollWidth: 400,
        overflows: false,
      },
      control: {
        rectWidth: 0,
        computedWidth: 'auto',
        clientWidth: 0,
        scrollWidth: 0,
        overflows: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
