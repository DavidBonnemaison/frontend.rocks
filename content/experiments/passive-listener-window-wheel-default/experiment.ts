import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'passive-listener-window-wheel-default',
  title: 'Window wheel and touchstart listeners default to passive',
  question:
    'Does omitting options on window.addEventListener for wheel or touchstart default to passive so preventDefault() leaves defaultPrevented false?',
  kind: 'fixture',
  fixture: {
    html: '<div id="probe">target</div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (eventType) => {
  let inHandlerDefaultPrevented = false;
  const handler = (e) => {
    e.preventDefault();
    inHandlerDefaultPrevented = e.defaultPrevented;
  };
  if (window.__omitOptions) {
    window.addEventListener(eventType, handler);
  } else {
    window.addEventListener(eventType, handler, { passive: false });
  }
  const ev = new Event(eventType, { bubbles: true, cancelable: true });
  const dispatchReturnValue = window.dispatchEvent(ev);
  window.removeEventListener(eventType, handler);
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
      label: 'Omit options on window.addEventListener',
      js: 'window.__omitOptions = true;',
    },
    control: {
      label: 'Pass explicit { passive: false } option',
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
    'window-wheel-default': {
      params: { eventType: 'wheel' },
      treatment: {
        eventType: 'wheel',
        defaultPrevented: false,
        inHandlerDefaultPrevented: false,
        dispatchReturnValue: true,
      },
      control: {
        eventType: 'wheel',
        defaultPrevented: true,
        inHandlerDefaultPrevented: true,
        dispatchReturnValue: false,
      },
    },
    'window-touchstart-default': {
      params: { eventType: 'touchstart' },
      treatment: {
        eventType: 'touchstart',
        defaultPrevented: false,
        inHandlerDefaultPrevented: false,
        dispatchReturnValue: true,
      },
      control: {
        eventType: 'touchstart',
        defaultPrevented: true,
        inHandlerDefaultPrevented: true,
        dispatchReturnValue: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
