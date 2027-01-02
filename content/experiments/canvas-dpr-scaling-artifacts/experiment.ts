import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'canvas-dpr-scaling-artifacts',
  title: 'Canvas Line Rendering Across Scale Factors',
  question: 'Does scaling a canvas element to match devicePixelRatio eliminate blurry antialiased stroke artifacts compared to fixed 1:1 internal dimensions?',
  kind: 'fixture',
  fixture: {
    html: `<canvas id="canvas" width="200" height="200" style="width: 200px; height: 200px;"></canvas>`,
    css: `canvas { image-rendering: auto; display: block; }`,
    js: `
window.__draw = (dprScaled) => {
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const dpr = 2;
  if (dprScaled) {
    canvas.width = 200 * dpr;
    canvas.height = 200 * dpr;
    canvas.style.width = '200px';
    canvas.style.height = '200px';
    ctx.scale(dpr, dpr);
  } else {
    canvas.width = 200;
    canvas.height = 200;
    canvas.style.width = '200px';
    canvas.style.height = '200px';
  }
  ctx.clearRect(0, 0, 200, 200);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10.5, 0);
  ctx.lineTo(10.5, 200);
  ctx.stroke();
};
`,
  },
  variants: {
    treatment: {
      label: 'DPR-scaled internal canvas buffer (High-DPI crisp buffer)',
      js: `window.__draw(true);`,
    },
    control: {
      label: 'Unscaled internal canvas buffer (1:1 with CSS pixels)',
      js: `window.__draw(false);`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__draw(true);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const canvas = ctx.doc.getElementById('canvas') as HTMLCanvasElement | null;
    if (!canvas) throw new Error('missing canvas');
    const width = canvas.width;
    const height = canvas.height;
    const styleWidth = canvas.style.width;
    const ratio = width / parseInt(styleWidth, 10);
    return {
      internalWidth: width,
      internalHeight: height,
      bufferToCssRatio: ratio,
    };
  },
  expect: {
    'canvas-buffer-resolution': {
      treatment: {
        internalWidth: 400,
        internalHeight: 400,
        bufferToCssRatio: 2,
      },
      control: {
        internalWidth: 200,
        internalHeight: 200,
        bufferToCssRatio: 1,
      },
    },
  },
  viewport: { width: 640, height: 480 },
});
