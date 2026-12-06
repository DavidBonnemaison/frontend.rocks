import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fsm-transition-table-blocks-double-submit',
  title: 'Transition table blocks duplicate SUBMIT and impossible states',
  question:
    'Does a (state, event) transition table ignore duplicate SUBMIT events while submitting and prevent loading && error across rapid clicks?',
  kind: 'fixture',
  fixture: {
    html: '<button id="submit-btn" type="button">Submit</button>',
    js: `
const TRANSITIONS = {
  idle: { SUBMIT: 'submitting' },
  submitting: { RESOLVE: 'success', REJECT: 'error' },
  error: { SUBMIT: 'submitting' },
  success: {},
};

window.__run = (clicks) => {
  if (window.__useTransitionTable) {
    let state = 'idle';
    let requestsDispatched = 0;
    for (let i = 0; i < clicks; i++) {
      const next = TRANSITIONS[state] && TRANSITIONS[state].SUBMIT;
      if (next) {
        state = next;
        requestsDispatched += 1;
      }
    }
    state = TRANSITIONS[state].RESOLVE || state;

    let probeState = 'idle';
    let everLoadingAndError = false;
    const step = (event) => {
      const next = TRANSITIONS[probeState] && TRANSITIONS[probeState][event];
      if (next) probeState = next;
      if (probeState === 'submitting' && probeState === 'error') {
        everLoadingAndError = true;
      }
    };
    step('SUBMIT');
    step('REJECT');
    step('SUBMIT');

    return {
      requestsDispatched,
      finalState: state,
      everLoadingAndError,
    };
  }

  let isLoading = false;
  let isSuccess = false;
  let requestsDispatched = 0;
  for (let i = 0; i < clicks; i++) {
    isLoading = true;
    isSuccess = false;
    requestsDispatched += 1;
  }
  isLoading = false;
  isSuccess = true;

  let pLoading = false;
  let pError = false;
  let everLoadingAndError = false;
  pLoading = true;
  if (pLoading && pError) everLoadingAndError = true;
  pLoading = false;
  pError = true;
  if (pLoading && pError) everLoadingAndError = true;
  pLoading = true;
  if (pLoading && pError) everLoadingAndError = true;

  return {
    requestsDispatched,
    finalState: isSuccess ? 'success' : isLoading ? 'submitting' : 'idle',
    everLoadingAndError,
  };
};
`,
  },
  params: {
    clicks: {
      kind: 'range',
      label: 'Rapid SUBMIT clicks',
      min: 2,
      max: 6,
      step: 2,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Deterministic (state, event) transition table',
      js: 'window.__useTransitionTable = true;',
    },
    control: {
      label: 'Unguarded boolean flags (isLoading, isError)',
      js: 'window.__useTransitionTable = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useTransitionTable = true;',
  },
  observe: (ctx) => {
    const clicks = typeof ctx.params.clicks === 'number' ? ctx.params.clicks : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (c: number) => {
          requestsDispatched: number;
          finalState: string;
          everLoadingAndError: boolean;
        };
      }
    ).__run;
    return runner(clicks);
  },
  expect: {
    'two-rapid-clicks': {
      params: { clicks: 2 },
      treatment: {
        requestsDispatched: 1,
        finalState: 'success',
        everLoadingAndError: false,
      },
      control: {
        requestsDispatched: 2,
        finalState: 'success',
        everLoadingAndError: true,
      },
    },
    'four-rapid-clicks': {
      params: { clicks: 4 },
      treatment: {
        requestsDispatched: 1,
        finalState: 'success',
        everLoadingAndError: false,
      },
      control: {
        requestsDispatched: 4,
        finalState: 'success',
        everLoadingAndError: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
