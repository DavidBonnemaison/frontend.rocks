import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fine-grained-signal-dynamic-dependency-cleanup',
  title: 'Dynamic dependency cleanup unsubscribes stale branch signals',
  question:
    'Does clearing stale signal subscriptions before re-evaluating a conditional effect prevent writes to the inactive branch from re-running it?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    js: `
window.__run = (inactiveWrites) => {
  /*@variant*/
  const toggle = createSignal(true);
  const a = createSignal(1);
  const b = createSignal(10);

  let runs = 0;
  let lastValue = 0;

  createEffect(() => {
    runs += 1;
    lastValue = toggle.get() ? a.get() : b.get();
  });

  toggle.set(false);
  const runsAfterToggleFlip = runs;

  const beforeInactive = runs;
  for (let i = 0; i < inactiveWrites; i++) {
    a.set(100 + i);
  }
  const runsDuringInactiveWrites = runs - beforeInactive;

  const beforeActive = runs;
  b.set(20);
  const runsAfterActiveWrite = runs - beforeActive;

  document.getElementById('out').textContent = String(lastValue);

  return {
    runsAfterToggleFlip,
    runsDuringInactiveWrites,
    runsAfterActiveWrite,
    lastValue,
  };
};`,
  },
  params: {
    inactiveWrites: {
      kind: 'range',
      label: 'Inactive Branch Writes',
      min: 1,
      max: 5,
      step: 1,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Effect clears dependency set before re-running',
      js: `
let active = null;
function cleanup(runner) {
  for (const dep of runner.deps) {
    dep.delete(runner);
  }
  runner.deps.clear();
}
function createSignal(initial) {
  let value = initial;
  const subs = new Set();
  return {
    get() {
      if (active) {
        subs.add(active);
        active.deps.add(subs);
      }
      return value;
    },
    set(next) {
      value = next;
      for (const runner of [...subs]) runner();
    },
  };
}
function createEffect(fn) {
  const runner = () => {
    cleanup(runner);
    const prev = active;
    active = runner;
    try {
      fn();
    } finally {
      active = prev;
    }
  };
  runner.deps = new Set();
  runner();
}`,
    },
    control: {
      label: 'Effect appends subscriptions without cleanup',
      js: `
let active = null;
function createSignal(initial) {
  let value = initial;
  const subs = new Set();
  return {
    get() {
      if (active) subs.add(active);
      return value;
    },
    set(next) {
      value = next;
      for (const runner of [...subs]) runner();
    },
  };
}
function createEffect(fn) {
  const runner = () => {
    const prev = active;
    active = runner;
    try {
      fn();
    } finally {
      active = prev;
    }
  };
  runner();
}`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'dep.delete(runner);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const inactiveWrites =
      typeof ctx.params.inactiveWrites === 'number' ? ctx.params.inactiveWrites : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          runsAfterToggleFlip: number;
          runsDuringInactiveWrites: number;
          runsAfterActiveWrite: number;
          lastValue: number;
        };
      }
    ).__run;
    return runner(inactiveWrites);
  },
  expect: {
    'inactive-writes-3': {
      params: { inactiveWrites: 3 },
      treatment: {
        runsAfterToggleFlip: 2,
        runsDuringInactiveWrites: 0,
        runsAfterActiveWrite: 1,
        lastValue: 20,
      },
      control: {
        runsAfterToggleFlip: 2,
        runsDuringInactiveWrites: 3,
        runsAfterActiveWrite: 1,
        lastValue: 20,
      },
    },
    'inactive-writes-5': {
      params: { inactiveWrites: 5 },
      treatment: {
        runsAfterToggleFlip: 2,
        runsDuringInactiveWrites: 0,
        runsAfterActiveWrite: 1,
        lastValue: 20,
      },
      control: {
        runsAfterToggleFlip: 2,
        runsDuringInactiveWrites: 5,
        runsAfterActiveWrite: 1,
        lastValue: 20,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
