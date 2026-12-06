import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'dom-event-passive-ignores-prevent-default',
  title: 'Passive event listeners ignore preventDefault() calls',
  question:
    'Does calling preventDefault() inside a { passive: true } listener leave event.defaultPrevented false?',
  kind: 'fixture',
  fixture: {
    html: '<button id="target" type="button">Wheel target</button>',
    js: `
const target = document.getElementById('target');
window.__passiveFlag = false;
/*@variant*/
window.__runPassiveTest = () => {
  const ac = new AbortController();
  let inHandlerDefaultPrevented = false;
  target.addEventListener('wheel', (e) => {
    e.preventDefault();
    inHandlerDefaultPrevented = e.defaultPrevented;
  }, { passive: window.__passiveFlag, signal: ac.signal });
  const ev = new Event('wheel', { bubbles: true, cancelable: true });
  const dispatchReturnValue = target.dispatchEvent(ev);
  ac.abort();
  return {
    passive: window.__passiveFlag,
    defaultPrevented: ev.defaultPrevented,
    inHandlerDefaultPrevented,
    dispatchReturnValue,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Passive listener ({ passive: true })',
      js: 'window.__passiveFlag = true;',
    },
    control: {
      label: 'Non-passive listener ({ passive: false })',
      js: 'window.__passiveFlag = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__passiveFlag = true;',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runPassiveTest: () => {
          passive: boolean;
          defaultPrevented: boolean;
          inHandlerDefaultPrevented: boolean;
          dispatchReturnValue: boolean;
        };
      }
    ).__runPassiveTest;
    return runner();
  },
  expect: {
    'passive-ignores-prevent-default': {
      treatment: {
        passive: true,
        defaultPrevented: false,
        inHandlerDefaultPrevented: false,
        dispatchReturnValue: true,
      },
      control: {
        passive: false,
        defaultPrevented: true,
        inHandlerDefaultPrevented: true,
        dispatchReturnValue: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
