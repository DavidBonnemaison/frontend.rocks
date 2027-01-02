import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'stale-closure-captures-old-const-binding',
  title: 'Mutable ref avoids stale per-render const closure',
  question:
    'Does a render-0 callback keep reading 0 from const count while a mutable ref observes the latest count?',
  kind: 'fixture',
  fixture: {
    html: '<div id="probe"><span id="latest"></span><span id="observed"></span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #probe { display: flex; gap: 8px; }',
    js: `
window.__run = (updates) => {
  const latestEl = document.getElementById('latest');
  const observedEl = document.getElementById('observed');
  const countRef = { current: 0 };
  let capturedCallback = null;
  let latestCount = 0;

  function render(nextCount) {
    const count = nextCount;
    countRef.current = nextCount;
    latestCount = nextCount;
    latestEl.textContent = String(latestCount);
    if (capturedCallback === null) {
      capturedCallback = () => (window.__useMutableRef ? countRef.current : count);
    }
  }

  for (let i = 0; i <= updates; i += 1) {
    render(i);
  }

  const observed = capturedCallback();
  observedEl.textContent = String(observed);

  return {
    renderCount: updates + 1,
    latestCount,
    observedFromRender0Callback: observed,
    matchesLatest: observed === latestCount,
  };
};
`,
  },
  params: {
    updates: {
      kind: 'range',
      label: 'Subsequent Renders',
      min: 2,
      max: 6,
      step: 1,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Read latest count through a shared mutable { current } ref',
      js: 'window.__useMutableRef = true;',
    },
    control: {
      label: 'Read closed-over const count binding from render 0',
      js: 'window.__useMutableRef = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useMutableRef = true;',
  },
  observe: async (ctx) => {
    const updates = typeof ctx.params.updates === 'number' ? ctx.params.updates : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          renderCount: number;
          latestCount: number;
          observedFromRender0Callback: number;
          matchesLatest: boolean;
        };
      }
    ).__run;
    return runner(updates);
  },
  expect: {
    'updates-3': {
      params: { updates: 3 },
      treatment: {
        renderCount: 4,
        latestCount: 3,
        observedFromRender0Callback: 3,
        matchesLatest: true,
      },
      control: {
        renderCount: 4,
        latestCount: 3,
        observedFromRender0Callback: 0,
        matchesLatest: false,
      },
    },
    'updates-5': {
      params: { updates: 5 },
      treatment: {
        renderCount: 6,
        latestCount: 5,
        observedFromRender0Callback: 5,
        matchesLatest: true,
      },
      control: {
        renderCount: 6,
        latestCount: 5,
        observedFromRender0Callback: 0,
        matchesLatest: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
