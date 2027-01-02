import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'debounce-trailing-collapses-burst',
  title: 'Trailing debounce collapses burst events into one final run',
  question:
    'Does trailing debounce via clearTimeout and setTimeout collapse a synchronous burst into one execution with the final value?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><span id="runs">0</span>:<span id="last">none</span></div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = (burstCount) => {
  return new Promise((resolve) => {
    const runsEl = document.getElementById('runs');
    const lastEl = document.getElementById('last');
    let runs = 0;
    let lastValue = null;
    let timerId = 0;

    const emit = (val) => {
      runs += 1;
      lastValue = val;
      if (runsEl) runsEl.textContent = String(runs);
      if (lastEl) lastEl.textContent = val;
    };

    const dispatch = (val) => {
      if (window.__enableDebounce) {
        clearTimeout(timerId);
        timerId = setTimeout(() => {
          emit(val);
        }, 15);
      } else {
        emit(val);
      }
    };

    for (let i = 1; i <= burstCount; i++) {
      dispatch('v' + i);
    }

    setTimeout(() => {
      resolve({
        burstCount,
        runs,
        lastValue,
        domRuns: Number(runsEl ? runsEl.textContent : 0),
      });
    }, 55);
  });
};`,
  },
  params: {
    burstCount: {
      kind: 'range',
      label: 'Burst events',
      min: 5,
      max: 15,
      step: 5,
      default: 5,
    },
  },
  variants: {
    treatment: {
      label: 'Trailing debounce with clearTimeout and setTimeout',
      js: 'window.__enableDebounce = true;',
    },
    control: {
      label: 'Direct unguarded dispatch on every event',
      js: 'window.__enableDebounce = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__enableDebounce = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const burstCount = typeof ctx.params.burstCount === 'number' ? ctx.params.burstCount : 5;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          burstCount: number;
          runs: number;
          lastValue: string | null;
          domRuns: number;
        }>;
      }
    ).__run;
    return await runner(burstCount);
  },
  expect: {
    'debounce-burst-5': {
      params: { burstCount: 5 },
      treatment: {
        burstCount: 5,
        runs: 1,
        lastValue: 'v5',
        domRuns: 1,
      },
      control: {
        burstCount: 5,
        runs: 5,
        lastValue: 'v5',
        domRuns: 5,
      },
    },
    'debounce-burst-10': {
      params: { burstCount: 10 },
      treatment: {
        burstCount: 10,
        runs: 1,
        lastValue: 'v10',
        domRuns: 1,
      },
      control: {
        burstCount: 10,
        runs: 10,
        lastValue: 'v10',
        domRuns: 10,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
