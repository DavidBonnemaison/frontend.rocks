import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fsm-abort-signal-one-way-transition',
  title: 'AbortController.abort() flips signal.aborted once without re-firing',
  question:
    'Does AbortController.abort() transition signal.aborted from false to true once and prevent subsequent abort() calls from re-firing abort?',
  kind: 'fixture',
  fixture: {
    html: '<div id="probe"></div>',
    js: `
window.__run = () => {
  if (window.__useAbortController) {
    const controller = new AbortController();
    const signal = controller.signal;
    let abortEvents = 0;
    signal.addEventListener('abort', () => {
      abortEvents += 1;
    });
    const beforeAbort = signal.aborted;
    controller.abort('first');
    const afterFirstAbort = signal.aborted;
    const firstReason = String(signal.reason);
    controller.abort('second');
    const afterSecondAbort = signal.aborted;
    const secondReason = String(signal.reason);
    return {
      beforeAbort,
      afterFirstAbort,
      afterSecondAbort,
      abortEvents,
      reasonLocked: firstReason === 'first' && secondReason === 'first',
    };
  }

  const target = new EventTarget();
  let aborted = false;
  let reason = '';
  let abortEvents = 0;
  target.addEventListener('abort', () => {
    abortEvents += 1;
  });
  const beforeAbort = aborted;
  const fireAbort = (nextReason) => {
    aborted = true;
    reason = nextReason;
    target.dispatchEvent(new Event('abort'));
  };
  fireAbort('first');
  const afterFirstAbort = aborted;
  const firstReason = reason;
  fireAbort('second');
  const afterSecondAbort = aborted;
  const secondReason = reason;
  return {
    beforeAbort,
    afterFirstAbort,
    afterSecondAbort,
    abortEvents,
    reasonLocked: firstReason === 'first' && secondReason === 'first',
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Native AbortController one-way transition',
      js: 'window.__useAbortController = true;',
    },
    control: {
      label: 'Unguarded EventTarget without terminal guard',
      js: 'window.__useAbortController = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useAbortController = true;',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __run: () => {
          beforeAbort: boolean;
          afterFirstAbort: boolean;
          afterSecondAbort: boolean;
          abortEvents: number;
          reasonLocked: boolean;
        };
      }
    ).__run;
    return runner();
  },
  expect: {
    'repeated-abort-fires-once': {
      treatment: {
        beforeAbort: false,
        afterFirstAbort: true,
        afterSecondAbort: true,
        abortEvents: 1,
        reasonLocked: true,
      },
      control: {
        beforeAbort: false,
        afterFirstAbort: true,
        afterSecondAbort: true,
        abortEvents: 2,
        reasonLocked: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
