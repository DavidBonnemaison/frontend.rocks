import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'bfcache-pagehide-visibilitychange-lifecycle',
  title: 'pagehide and visibilitychange preserve PageTransitionEvent persisted state',
  question:
    'Do window pagehide and document visibilitychange listeners fire synchronously via dispatchEvent with boolean event.persisted preserved on PageTransitionEvent, unlike a plain Event?',
  kind: 'fixture',
  fixture: {
    html: `<div id="lifecycle-probe">ready</div>`,
    js: `
window.__runLifecycle = () => {
  const log = [];
  let pagehidePersisted = null;
  const onPageHide = (event) => {
    pagehidePersisted = typeof event.persisted === 'boolean' ? event.persisted : null;
    log.push({ type: 'pagehide', persisted: pagehidePersisted });
  };
  const onVisibilityChange = () => {
    log.push({ type: 'visibilitychange', state: document.visibilityState });
  };
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisibilityChange);
  /*@variant*/
  window.removeEventListener('pagehide', onPageHide);
  document.removeEventListener('visibilitychange', onVisibilityChange);
  return {
    events: log.map((e) => e.type),
    pagehidePersisted,
    hasBooleanPersisted: typeof pagehidePersisted === 'boolean',
    visibilityListenerFired: log.some((e) => e.type === 'visibilitychange'),
    visibilityStateType: typeof document.visibilityState,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Dispatch PageTransitionEvent(pagehide, persisted: true) + visibilitychange',
      js: `
window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
document.dispatchEvent(new Event('visibilitychange'));`,
    },
    control: {
      label: 'Dispatch plain Event(pagehide) without persisted + visibilitychange',
      js: `
window.dispatchEvent(new Event('pagehide'));
document.dispatchEvent(new Event('visibilitychange'));`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: ', { persisted: true }',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runLifecycle: () => {
          events: string[];
          pagehidePersisted: boolean | null;
          hasBooleanPersisted: boolean;
          visibilityListenerFired: boolean;
          visibilityStateType: string;
        };
      }
    ).__runLifecycle;
    return runner();
  },
  expect: {
    'pagehide-persisted-lifecycle': {
      treatment: {
        events: ['pagehide', 'visibilitychange'],
        pagehidePersisted: true,
        hasBooleanPersisted: true,
        visibilityListenerFired: true,
        visibilityStateType: 'string',
      },
      control: {
        events: ['pagehide', 'visibilitychange'],
        pagehidePersisted: null,
        hasBooleanPersisted: false,
        visibilityListenerFired: true,
        visibilityStateType: 'string',
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
