import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'passive-listener-non-root-element-cancelable',
  title: 'Non-root element listeners default to non-passive',
  question:
    'Does omitting options on a non-root div listener default to non-passive so preventDefault() sets defaultPrevented true, unlike { passive: true }?',
  kind: 'fixture',
  fixture: {
    html: '<div id="box">scrollable box</div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (eventType) => {
  const box = document.getElementById('box');
  let inHandlerDefaultPrevented = false;
  const handler = (e) => {
    e.preventDefault();
    inHandlerDefaultPrevented = e.defaultPrevented;
  };
  if (window.__omitOptions) {
    box.addEventListener(eventType, handler);
  } else {
    box.addEventListener(eventType, handler, { passive: true });
  }
  const ev = new Event(eventType, { bubbles: true, cancelable: true });
  const dispatchReturnValue = box.dispatchEvent(ev);
  box.removeEventListener(eventType, handler);
  return {
    eventType,
    defaultPrevented: ev.defaultPrevented,
    inHandlerDefaultPrevented,
    dispatchReturnValue,
  };
};
`,
  },
  params: {
    eventType: {
      kind: 'select',
      label: 'Event Type',
      options: ['wheel', 'touchstart'],
      default: 'wheel',
    },
  },
  variants: {
    treatment: {
      label: 'Omit options on non-root div listener',
      js: 'window.__omitOptions = true;',
    },
    control: {
      label: 'Pass explicit { passive: true } option',
      js: 'window.__omitOptions = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__omitOptions = true;',
  },
  observe: (ctx) => {
    const eventType =
      typeof ctx.params.eventType === 'string' ? ctx.params.eventType : 'wheel';
    const runner = (
      ctx.win as unknown as {
        __run: (t: string) => {
          eventType: string;
          defaultPrevented: boolean;
          inHandlerDefaultPrevented: boolean;
          dispatchReturnValue: boolean;
        };
      }
    ).__run;
    return runner(eventType);
  },
  expect: {
    'div-wheel-non-passive': {
      params: { eventType: 'wheel' },
      treatment: {
        eventType: 'wheel',
        defaultPrevented: true,
        inHandlerDefaultPrevented: true,
        dispatchReturnValue: false,
      },
      control: {
        eventType: 'wheel',
        defaultPrevented: false,
        inHandlerDefaultPrevented: false,
        dispatchReturnValue: true,
      },
    },
    'div-touchstart-non-passive': {
      params: { eventType: 'touchstart' },
      treatment: {
        eventType: 'touchstart',
        defaultPrevented: true,
        inHandlerDefaultPrevented: true,
        dispatchReturnValue: false,
      },
      control: {
        eventType: 'touchstart',
        defaultPrevented: false,
        inHandlerDefaultPrevented: false,
        dispatchReturnValue: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
