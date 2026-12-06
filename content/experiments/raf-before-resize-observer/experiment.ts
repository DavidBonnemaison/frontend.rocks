import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'raf-before-resize-observer',
  title: 'requestAnimationFrame executes before ResizeObserver in frame rendering',
  question: 'Does a requestAnimationFrame callback execute before the ResizeObserver callback when an element resizes?',
  kind: 'fixture',
  fixture: {
    html: '<div id="box"></div>',
    css: 'body { margin: 0; padding: 0; } #box { width: 100px; height: 100px; background: #3b82f6; box-sizing: border-box; }',
    js: `
window.__log = [];
window.__reportedWidth = 0;
const box = document.getElementById('box');
let initialFired = false;

const ro = new ResizeObserver((entries) => {
  if (!initialFired) {
    initialFired = true;
    return;
  }
  for (const entry of entries) {
    window.__log.push('resize-observer');
    window.__reportedWidth = Math.round(entry.contentRect.width);
  }
});
ro.observe(box);

window.__run = (delta) => {
  return new Promise((resolve) => {
    window.__log = [];
    window.__reportedWidth = 0;
    const targetWidth = 100 + delta;

    if (window.__useRenderingStep) {
      box.style.width = targetWidth + 'px';
      requestAnimationFrame(() => {
        window.__log.push('raf');
      });

      let frames = 0;
      const check = () => {
        frames++;
        if (window.__log.length >= 2 || frames > 60) {
          resolve({
            sequence: window.__log,
            reportedWidth: window.__reportedWidth,
          });
        } else {
          requestAnimationFrame(check);
        }
      };
      requestAnimationFrame(check);
    } else {
      window.__reportedWidth = targetWidth;
      window.__log.push('resize-observer');
      window.__log.push('raf');
      resolve({
        sequence: window.__log,
        reportedWidth: window.__reportedWidth,
      });
    }
  });
};
`,
  },
  params: {
    delta: {
      kind: 'range',
      label: 'Width Delta',
      min: 20,
      max: 100,
      step: 20,
      default: 60,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Natural frame rendering pipeline',
      js: 'window.__useRenderingStep = true;',
    },
    control: {
      label: 'Manual execution outside frame rendering',
      js: 'window.__useRenderingStep = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useRenderingStep = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const delta = typeof ctx.params.delta === 'number' ? ctx.params.delta : 60;
    const runner = (ctx.win as unknown as { __run: (d: number) => Promise<{ sequence: string[]; reportedWidth: number }> }).__run;
    return await runner(delta);
  },
  expect: {
    'raf-before-resize-observer-60': {
      params: { delta: 60 },
      treatment: {
        sequence: ['raf', 'resize-observer'],
        reportedWidth: 160,
      },
      control: {
        sequence: ['resize-observer', 'raf'],
        reportedWidth: 160,
      },
    },
    'raf-before-resize-observer-100': {
      params: { delta: 100 },
      treatment: {
        sequence: ['raf', 'resize-observer'],
        reportedWidth: 200,
      },
      control: {
        sequence: ['resize-observer', 'raf'],
        reportedWidth: 200,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
