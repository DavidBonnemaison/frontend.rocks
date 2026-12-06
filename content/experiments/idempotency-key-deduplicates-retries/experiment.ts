import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'idempotency-key-deduplicates-retries',
  title: 'Stable Idempotency-Key deduplicates retried mutations',
  question:
    'Does reusing a stable Idempotency-Key header across retries execute the mutation once while rotating keys executes duplicate charges?',
  kind: 'fixture',
  fixture: {
    html: '<div id="ledger"><span id="charges">0</span><span id="status">idle</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #ledger { display: flex; gap: 8px; }',
    js: `
window.__run = async (retries) => {
  const chargesEl = document.getElementById('charges');
  const statusEl = document.getElementById('status');
  const entry = { orderId: 'ord-1', amount: 49, idempotencyKey: 'key-fixed-001' };
  const seenKeys = new Map();
  const sentKeys = [];
  let executedCharges = 0;
  let replayedFinal = false;

  function serverReceive(headers, dropAck) {
    const key = headers.get('Idempotency-Key');
    sentKeys.push(key);
    let result;
    if (seenKeys.has(key)) {
      result = { replayed: true, chargeId: seenKeys.get(key) };
    } else {
      executedCharges += 1;
      seenKeys.set(key, executedCharges);
      result = { replayed: false, chargeId: executedCharges };
    }
    if (dropAck) {
      return Promise.reject(new TypeError('network error'));
    }
    return Promise.resolve(result);
  }

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    const headers = new Headers();
    const key = window.__reuseKey ? entry.idempotencyKey : 'key-attempt-' + attempt;
    headers.set('Idempotency-Key', key);
    try {
      const res = await serverReceive(headers, attempt < retries);
      replayedFinal = res.replayed;
    } catch {
      // Dropped response after server commit; retry loop continues.
    }
  }

  chargesEl.textContent = String(executedCharges);
  statusEl.textContent = replayedFinal ? 'deduplicated' : 'duplicated';

  return {
    attempts: retries,
    executedCharges,
    uniqueKeysSent: new Set(sentKeys).size,
    replayedFinal,
    domCharges: Number(chargesEl.textContent),
    status: statusEl.textContent,
  };
};
`,
  },
  params: {
    retries: {
      kind: 'range',
      label: 'Retry Attempts',
      min: 2,
      max: 4,
      step: 2,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Reuse enqueue-time Idempotency-Key across retries',
      js: 'window.__reuseKey = true;',
    },
    control: {
      label: 'Generate a fresh Idempotency-Key on each retry',
      js: 'window.__reuseKey = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__reuseKey = true;',
  },
  observe: async (ctx) => {
    const retries = typeof ctx.params.retries === 'number' ? ctx.params.retries : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          attempts: number;
          executedCharges: number;
          uniqueKeysSent: number;
          replayedFinal: boolean;
          domCharges: number;
          status: string;
        }>;
      }
    ).__run;
    return await runner(retries);
  },
  expect: {
    'retries-2': {
      params: { retries: 2 },
      treatment: {
        attempts: 2,
        executedCharges: 1,
        uniqueKeysSent: 1,
        replayedFinal: true,
        domCharges: 1,
        status: 'deduplicated',
      },
      control: {
        attempts: 2,
        executedCharges: 2,
        uniqueKeysSent: 2,
        replayedFinal: false,
        domCharges: 2,
        status: 'duplicated',
      },
    },
    'retries-4': {
      params: { retries: 4 },
      treatment: {
        attempts: 4,
        executedCharges: 1,
        uniqueKeysSent: 1,
        replayedFinal: true,
        domCharges: 1,
        status: 'deduplicated',
      },
      control: {
        attempts: 4,
        executedCharges: 4,
        uniqueKeysSent: 4,
        replayedFinal: false,
        domCharges: 4,
        status: 'duplicated',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
