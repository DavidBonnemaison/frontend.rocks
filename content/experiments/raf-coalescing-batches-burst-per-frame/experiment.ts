import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'raf-coalescing-batches-burst-per-frame',
  title: 'rAF gate flag coalesces burst triggers into one frame callback',
  question:
    'Does a requestAnimationFrame gate flag coalesce 20 synchronous triggers into one frame callback carrying the latest value?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><span id="runs">0</span>:<span id="latest">none</span></div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = () => {
  return new Promise((resolve) => {
    const runsEl = document.getElementById('runs');
    const latestEl = document.getElementById('latest');
    let runs = 0;
    let pending = false;
    let latestValue = '';

    const applyUpdate = (val) => {
      runs += 1;
      if (runsEl) runsEl.textContent = String(runs);
      if (latestEl) latestEl.textContent = val;
    };

    const trigger = (val) => {
      latestValue = val;
      if (window.__enableRafCoalesce) {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => {
          pending = false;
          applyUpdate(latestValue);
        });
      } else {
        applyUpdate(val);
      }
    };

    for (let i = 1; i <= 20; i++) {
      trigger('x' + i);
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve({
          triggers: 20,
          runs,
          latestValue,
          domLatest: latestEl ? latestEl.textContent : '',
          domRuns: Number(runsEl ? runsEl.textContent : 0),
        });
      });
    });
  });
};`,
  },
  variants: {
    treatment: {
      label: 'Coalesce burst with pending requestAnimationFrame flag',
      js: 'window.__enableRafCoalesce = true;',
    },
    control: {
      label: 'Execute handler directly on each synchronous trigger',
      js: 'window.__enableRafCoalesce = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__enableRafCoalesce = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const runner = (
      ctx.win as unknown as {
        __run: () => Promise<{
          triggers: number;
          runs: number;
          latestValue: string;
          domLatest: string;
          domRuns: number;
        }>;
      }
    ).__run;
    return await runner();
  },
  expect: {
    'coalesce-20-triggers': {
      treatment: {
        triggers: 20,
        runs: 1,
        latestValue: 'x20',
        domLatest: 'x20',
        domRuns: 1,
      },
      control: {
        triggers: 20,
        runs: 20,
        latestValue: 'x20',
        domLatest: 'x20',
        domRuns: 20,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
