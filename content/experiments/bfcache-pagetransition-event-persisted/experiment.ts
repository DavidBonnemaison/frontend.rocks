import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'bfcache-pagetransition-event-persisted',
  title: 'PageTransitionEvent exposes boolean persisted on window pageshow listeners',
  question:
    'Does dispatching PageTransitionEvent("pageshow", { persisted }) on window expose a boolean event.persisted flag for distinguishing bfcache restores from initial loads, unlike a plain Event?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__run = (persisted) => {
  let calls = 0;
  let restoredCalls = 0;
  let seenPersisted;
  const onPageShow = (event) => {
    calls += 1;
    seenPersisted = event.persisted;
    if (event.persisted) restoredCalls += 1;
  };
  window.addEventListener('pageshow', onPageShow);
  /*@variant*/
  window.removeEventListener('pageshow', onPageShow);
  return {
    calls,
    restoredCalls,
    hasBooleanPersisted: typeof seenPersisted === 'boolean',
    persistedValue: typeof seenPersisted === 'boolean' ? seenPersisted : null,
  };
};`,
  },
  params: {
    persisted: {
      kind: 'toggle',
      label: 'Cached restore (persisted)',
      default: true,
    },
  },
  variants: {
    treatment: {
      label: 'PageTransitionEvent with { persisted } initializer',
      js: `window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }));`,
    },
    control: {
      label: 'Plain Event lacking PageTransitionEventInit',
      js: `window.dispatchEvent(new Event('pageshow'));`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: ', { persisted }',
  },
  observe: (ctx) => {
    const persisted = typeof ctx.params.persisted === 'boolean' ? ctx.params.persisted : true;
    const runner = (
      ctx.win as unknown as {
        __run: (p: boolean) => {
          calls: number;
          restoredCalls: number;
          hasBooleanPersisted: boolean;
          persistedValue: boolean | null;
        };
      }
    ).__run;
    return runner(persisted);
  },
  expect: {
    'persisted-false': {
      params: { persisted: false },
      treatment: {
        calls: 1,
        restoredCalls: 0,
        hasBooleanPersisted: true,
        persistedValue: false,
      },
      control: {
        calls: 1,
        restoredCalls: 0,
        hasBooleanPersisted: false,
        persistedValue: null,
      },
    },
    'persisted-true': {
      params: { persisted: true },
      treatment: {
        calls: 1,
        restoredCalls: 1,
        hasBooleanPersisted: true,
        persistedValue: true,
      },
      control: {
        calls: 1,
        restoredCalls: 0,
        hasBooleanPersisted: false,
        persistedValue: null,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
