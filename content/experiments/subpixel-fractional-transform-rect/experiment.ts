import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'subpixel-fractional-transform-rect',
  title: 'translateX(0.5px) shifts getBoundingClientRect().left but not offsetLeft',
  question:
    'Does transform: translateX(0.5px) shift getBoundingClientRect().left by 0.5px while leaving offsetLeft unchanged at 0?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><div id="box"></div></div>',
    css: 'body { margin: 0; } #stage { position: relative; width: 200px; height: 80px; } #box { width: 60px; height: 40px; background: #38bdf8; }',
  },
  variants: {
    treatment: {
      label: 'CSS transform: translateX(0.5px) applied',
      css: '#box { transform: translateX(0.5px); }',
    },
    control: {
      label: 'Identity transform: none applied',
      css: '#box { transform: none; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'translateX(0.5px)',
  },
  observe: (ctx) => {
    const box = ctx.doc.getElementById('box');
    if (!box) throw new Error('missing #box');
    const rectLeft = Math.round(box.getBoundingClientRect().left * 100) / 100;
    const offsetLeft = box.offsetLeft;
    return {
      rectLeft,
      offsetLeft,
      subpixelDelta: Math.round((rectLeft - offsetLeft) * 100) / 100,
    };
  },
  expect: {
    'half-pixel-translate': {
      treatment: {
        rectLeft: 0.5,
        offsetLeft: 0,
        subpixelDelta: 0.5,
      },
      control: {
        rectLeft: 0,
        offsetLeft: 0,
        subpixelDelta: 0,
      },
    },
  },
  viewport: { width: 400, height: 240 },
});
