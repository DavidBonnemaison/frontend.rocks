import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'webcrypto-getrandomvalues-quota-limit',
  title: 'Crypto.getRandomValues enforces 65536-byte QuotaExceededError limit',
  question:
    'Does crypto.getRandomValues() fill buffers up to 65536 bytes and throw QuotaExceededError at 65537 bytes?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: 'body { margin: 0; font-family: monospace; }',
    js: `
window.__run = (byteLength) => {
  const outEl = document.getElementById('out');
  const validBuf = new Uint8Array(byteLength);
  let validFilled = false;

  if (window.__enforceQuota) {
    crypto.getRandomValues(validBuf);
    let sum = 0;
    for (let i = 0; i < validBuf.length; i++) sum += validBuf[i];
    validFilled = validBuf.byteLength === byteLength && sum > 0;
  }

  let overLimitError = 'none';
  const overBuf = new Uint8Array(65537);
  if (window.__enforceQuota) {
    try {
      crypto.getRandomValues(overBuf);
    } catch (err) {
      overLimitError =
        err && typeof err === 'object' && 'name' in err ? String(err.name) : String(err);
    }
  }

  const result = {
    byteLength,
    validFilled,
    overLimitError,
  };
  outEl.textContent = JSON.stringify(result);
  return result;
};
`,
  },
  params: {
    byteLength: {
      kind: 'select',
      label: 'Buffer Size (bytes)',
      options: ['32', '65536'],
      default: '32',
    },
  },
  variants: {
    treatment: {
      label: 'Call crypto.getRandomValues within and above 65536 bytes',
      js: 'window.__enforceQuota = true;',
    },
    control: {
      label: 'Skip crypto.getRandomValues calls on allocated buffers',
      js: 'window.__enforceQuota = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__enforceQuota = true;',
  },
  observe: async (ctx) => {
    const raw = typeof ctx.params.byteLength === 'string' ? ctx.params.byteLength : '32';
    const byteLength = Number(raw);
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          byteLength: number;
          validFilled: boolean;
          overLimitError: string;
        };
      }
    ).__run;
    return runner(byteLength);
  },
  expect: {
    'quota-limit-32-vs-65537': {
      params: { byteLength: '32' },
      treatment: {
        byteLength: 32,
        validFilled: true,
        overLimitError: 'QuotaExceededError',
      },
      control: {
        byteLength: 32,
        validFilled: false,
        overLimitError: 'none',
      },
    },
    'quota-limit-65536-vs-65537': {
      params: { byteLength: '65536' },
      treatment: {
        byteLength: 65536,
        validFilled: true,
        overLimitError: 'QuotaExceededError',
      },
      control: {
        byteLength: 65536,
        validFilled: false,
        overLimitError: 'none',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
