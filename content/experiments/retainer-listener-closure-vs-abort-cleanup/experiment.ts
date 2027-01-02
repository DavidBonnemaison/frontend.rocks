import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'retainer-listener-closure-vs-abort-cleanup',
  title: 'Window listener keeps firing on detached element until aborted',
  question:
    'Does a window listener capturing a detached element keep firing on dispatch unless aborted via AbortController?',
  kind: 'fixture',
  fixture: {
    html: '<div id="mount"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__seq = 0;
window.__run = (dispatchCount) => {
  const mount = document.getElementById('mount');
  mount.textContent = '';

  const eventName = 'app-tick-' + (++window.__seq);
  let callsAfterRemove = 0;
  let detachedTextObserved = '';
  const controller = new AbortController();
  let teardownRef = null;

  function mountWidget() {
    const panel = document.createElement('div');
    panel.textContent = 'Widget';
    mount.appendChild(panel);

    const onTick = () => {
      if (!panel.isConnected) {
        callsAfterRemove += 1;
        detachedTextObserved = panel.textContent || '';
      }
    };

    if (window.__leakListener) {
      window.addEventListener(eventName, onTick);
      teardownRef = () => window.removeEventListener(eventName, onTick);
    } else {
      window.addEventListener(eventName, onTick, { signal: controller.signal });
      teardownRef = () => controller.abort();
    }
    return panel;
  }

  let panelRef = mountWidget();
  panelRef.remove();
  const isConnectedAfterRemove = panelRef.isConnected;
  panelRef = null;

  if (!window.__leakListener) {
    controller.abort();
  }

  for (let i = 0; i < dispatchCount; i++) {
    window.dispatchEvent(new Event(eventName));
  }

  const result = {
    isConnectedAfterRemove,
    callsAfterRemove,
    detachedTextObserved,
    listenerFiredAfterRemove: callsAfterRemove > 0,
  };

  if (teardownRef) teardownRef();
  return result;
};
`,
  },
  params: {
    dispatchCount: {
      kind: 'range',
      label: 'Dispatched Events',
      min: 2,
      max: 6,
      step: 2,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Window listener left active after panel.remove()',
      js: 'window.__leakListener = true;',
    },
    control: {
      label: 'Listener removed via AbortController.abort()',
      js: 'window.__leakListener = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__leakListener = true;',
  },
  observe: (ctx) => {
    const dispatchCount =
      typeof ctx.params.dispatchCount === 'number' ? ctx.params.dispatchCount : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          isConnectedAfterRemove: boolean;
          callsAfterRemove: number;
          detachedTextObserved: string;
          listenerFiredAfterRemove: boolean;
        };
      }
    ).__run;
    return runner(dispatchCount);
  },
  expect: {
    'dispatch-2-events': {
      params: { dispatchCount: 2 },
      treatment: {
        isConnectedAfterRemove: false,
        callsAfterRemove: 2,
        detachedTextObserved: 'Widget',
        listenerFiredAfterRemove: true,
      },
      control: {
        isConnectedAfterRemove: false,
        callsAfterRemove: 0,
        detachedTextObserved: '',
        listenerFiredAfterRemove: false,
      },
    },
    'dispatch-4-events': {
      params: { dispatchCount: 4 },
      treatment: {
        isConnectedAfterRemove: false,
        callsAfterRemove: 4,
        detachedTextObserved: 'Widget',
        listenerFiredAfterRemove: true,
      },
      control: {
        isConnectedAfterRemove: false,
        callsAfterRemove: 0,
        detachedTextObserved: '',
        listenerFiredAfterRemove: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
