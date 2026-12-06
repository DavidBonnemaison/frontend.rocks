import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'optimistic-version-guard-drops-stale-response',
  title: 'Monotonic token guard drops out-of-order stale response',
  question:
    'Does a monotonically incremented request token drop an out-of-order earlier response while unguarded reconciliation overwrites newer state?',
  kind: 'fixture',
  fixture: {
    html: '<div id="toggle"><span id="label"></span><span id="applied">0</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #toggle { display: flex; gap: 8px; }',
    js: `
window.__run = async (staleDelayMs) => {
  const labelEl = document.getElementById('label');
  const appliedEl = document.getElementById('applied');
  let latestToken = 0;
  let appliedCount = 0;
  let currentValue = 'unliked';
  let resolveFirst;
  let resolveSecond;

  function sendMutation(nextValue, useSlow) {
    const token = ++latestToken;
    currentValue = nextValue;
    labelEl.textContent = currentValue;

    const p = new Promise((resolve) => {
      if (useSlow) {
        resolveFirst = () => resolve({ value: nextValue, token });
      } else {
        resolveSecond = () => resolve({ value: nextValue, token });
      }
    });

    return p.then((serverData) => {
      if (window.__useVersionGuard && serverData.token !== latestToken) {
        return { dropped: true, token: serverData.token };
      }
      currentValue = serverData.value;
      labelEl.textContent = currentValue;
      appliedCount += 1;
      appliedEl.textContent = String(appliedCount);
      return { dropped: false, token: serverData.token };
    });
  }

  const req1 = sendMutation('liked', true);
  const req2 = sendMutation('unliked', false);

  resolveSecond();
  const res2 = await req2;
  await new Promise((r) => setTimeout(r, staleDelayMs));
  resolveFirst();
  const res1 = await req1;

  return {
    finalDomLabel: labelEl.textContent,
    latestToken,
    appliedCount,
    staleDropped: res1.dropped,
    newestApplied: !res2.dropped,
  };
};
`,
  },
  params: {
    staleDelayMs: {
      kind: 'range',
      label: 'Stale Response Delay',
      min: 10,
      max: 50,
      step: 20,
      default: 10,
      unit: 'ms',
    },
  },
  variants: {
    treatment: {
      label: 'Guard reconciliation with monotonic request token',
      js: 'window.__useVersionGuard = true;',
    },
    control: {
      label: 'Reconcile every response without token guard',
      js: 'window.__useVersionGuard = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useVersionGuard = true;',
  },
  observe: async (ctx) => {
    const staleDelayMs =
      typeof ctx.params.staleDelayMs === 'number' ? ctx.params.staleDelayMs : 10;
    const runner = (
      ctx.win as unknown as {
        __run: (d: number) => Promise<{
          finalDomLabel: string;
          latestToken: number;
          appliedCount: number;
          staleDropped: boolean;
          newestApplied: boolean;
        }>;
      }
    ).__run;
    return await runner(staleDelayMs);
  },
  expect: {
    'stale-delay-10': {
      params: { staleDelayMs: 10 },
      treatment: {
        finalDomLabel: 'unliked',
        latestToken: 2,
        appliedCount: 1,
        staleDropped: true,
        newestApplied: true,
      },
      control: {
        finalDomLabel: 'liked',
        latestToken: 2,
        appliedCount: 2,
        staleDropped: false,
        newestApplied: true,
      },
    },
    'stale-delay-30': {
      params: { staleDelayMs: 30 },
      treatment: {
        finalDomLabel: 'unliked',
        latestToken: 2,
        appliedCount: 1,
        staleDropped: true,
        newestApplied: true,
      },
      control: {
        finalDomLabel: 'liked',
        latestToken: 2,
        appliedCount: 2,
        staleDropped: false,
        newestApplied: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
