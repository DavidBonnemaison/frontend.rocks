import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'abortsignal-any-propagates-first-reason',
  title: 'AbortSignal.any() propagates first source abort reason',
  question:
    'Does AbortSignal.any([c1.signal, c2.signal]) abort with c1 reason when c1.abort() fires while unlinked c2.signal remains non-aborted?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">idle</div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (reasonText) => {
  const statusEl = document.getElementById('status');
  const c1 = new AbortController();
  const c2 = new AbortController();
  const combined = window.__useSignalAny
    ? AbortSignal.any([c1.signal, c2.signal])
    : c2.signal;

  let abortEventCount = 0;
  combined.addEventListener('abort', () => {
    abortEventCount += 1;
  });

  c1.abort(reasonText);
  statusEl.textContent = combined.aborted ? String(combined.reason) : 'active';

  return {
    c1Aborted: c1.signal.aborted,
    c2Aborted: c2.signal.aborted,
    combinedAborted: combined.aborted,
    combinedReason: combined.reason === undefined ? null : String(combined.reason),
    abortEventCount,
    statusText: statusEl.textContent,
  };
};
`,
  },
  params: {
    reasonText: {
      kind: 'select',
      label: 'Abort Reason',
      options: ['cancelled', 'superseded'],
      default: 'cancelled',
    },
  },
  variants: {
    treatment: {
      label: 'Compose signals with AbortSignal.any([c1.signal, c2.signal])',
      js: 'window.__useSignalAny = true;',
    },
    control: {
      label: 'Read unlinked c2.signal without AbortSignal.any()',
      js: 'window.__useSignalAny = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useSignalAny = true;',
  },
  observe: async (ctx) => {
    const reasonText =
      typeof ctx.params.reasonText === 'string' ? ctx.params.reasonText : 'cancelled';
    const runner = (
      ctx.win as unknown as {
        __run: (r: string) => {
          c1Aborted: boolean;
          c2Aborted: boolean;
          combinedAborted: boolean;
          combinedReason: string | null;
          abortEventCount: number;
          statusText: string;
        };
      }
    ).__run;
    return runner(reasonText);
  },
  expect: {
    'reason-cancelled': {
      params: { reasonText: 'cancelled' },
      treatment: {
        c1Aborted: true,
        c2Aborted: false,
        combinedAborted: true,
        combinedReason: 'cancelled',
        abortEventCount: 1,
        statusText: 'cancelled',
      },
      control: {
        c1Aborted: true,
        c2Aborted: false,
        combinedAborted: false,
        combinedReason: null,
        abortEventCount: 0,
        statusText: 'active',
      },
    },
    'reason-superseded': {
      params: { reasonText: 'superseded' },
      treatment: {
        c1Aborted: true,
        c2Aborted: false,
        combinedAborted: true,
        combinedReason: 'superseded',
        abortEventCount: 1,
        statusText: 'superseded',
      },
      control: {
        c1Aborted: true,
        c2Aborted: false,
        combinedAborted: false,
        combinedReason: null,
        abortEventCount: 0,
        statusText: 'active',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
