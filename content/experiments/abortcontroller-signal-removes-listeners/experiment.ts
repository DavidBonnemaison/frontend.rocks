import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'abortcontroller-signal-removes-listeners',
  title: 'AbortController signal removes all listeners on abort',
  question:
    'Does passing { signal: controller.signal } to addEventListener remove all registered listeners on abort() while omitting signal leaves them firing?',
  kind: 'fixture',
  fixture: {
    html: '<div id="mount"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (listenerCount) => {
  const mount = document.getElementById('mount');
  const target = document.createElement('button');
  target.type = 'button';
  target.textContent = 'Dispatch';
  mount.replaceChildren(target);

  const ac = new AbortController();
  let aborted = false;
  let invocationsBeforeAbort = 0;
  let invocationsAfterAbort = 0;

  for (let i = 0; i < listenerCount; i++) {
    const handler = () => {
      if (aborted) {
        invocationsAfterAbort += 1;
      } else {
        invocationsBeforeAbort += 1;
      }
    };
    if (window.__useAbortSignal) {
      target.addEventListener('ping', handler, { signal: ac.signal });
    } else {
      target.addEventListener('ping', handler);
    }
  }

  target.dispatchEvent(new Event('ping'));
  ac.abort();
  aborted = true;
  target.dispatchEvent(new Event('ping'));

  return {
    listenerCount,
    signalAborted: ac.signal.aborted,
    invocationsBeforeAbort,
    invocationsAfterAbort,
  };
};
`,
  },
  params: {
    listenerCount: {
      kind: 'range',
      label: 'Listener Count',
      min: 2,
      max: 5,
      step: 3,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Pass { signal: controller.signal } to addEventListener',
      js: 'window.__useAbortSignal = true;',
    },
    control: {
      label: 'Register listeners without AbortSignal option',
      js: 'window.__useAbortSignal = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useAbortSignal = true;',
  },
  observe: async (ctx) => {
    const listenerCount =
      typeof ctx.params.listenerCount === 'number' ? ctx.params.listenerCount : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          listenerCount: number;
          signalAborted: boolean;
          invocationsBeforeAbort: number;
          invocationsAfterAbort: number;
        };
      }
    ).__run;
    return runner(listenerCount);
  },
  expect: {
    'listeners-2': {
      params: { listenerCount: 2 },
      treatment: {
        listenerCount: 2,
        signalAborted: true,
        invocationsBeforeAbort: 2,
        invocationsAfterAbort: 0,
      },
      control: {
        listenerCount: 2,
        signalAborted: true,
        invocationsBeforeAbort: 2,
        invocationsAfterAbort: 2,
      },
    },
    'listeners-5': {
      params: { listenerCount: 5 },
      treatment: {
        listenerCount: 5,
        signalAborted: true,
        invocationsBeforeAbort: 5,
        invocationsAfterAbort: 0,
      },
      control: {
        listenerCount: 5,
        signalAborted: true,
        invocationsBeforeAbort: 5,
        invocationsAfterAbort: 5,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
