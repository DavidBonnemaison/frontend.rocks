import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'resumable-json-script-data-block',
  title: 'JSON script data blocks stay inert and parse on demand',
  question:
    'Does script type="application/json" avoid boot JS execution while deserializing state via JSON.parse?',
  kind: 'fixture',
  fixture: {
    html: '<div id="host"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (qty) => {
  window.__ran = false;
  const host = document.getElementById('host');
  host.innerHTML = '';

  const probeScript = document.createElement('script');
  probeScript.type = window.__useDataBlock ? 'application/json' : 'text/javascript';
  probeScript.textContent = 'window.__ran = true;';
  host.appendChild(probeScript);

  const dataScript = document.createElement('script');
  dataScript.id = 'state-data';
  dataScript.type = window.__useDataBlock ? 'application/json' : 'text/javascript';
  dataScript.textContent = window.__useDataBlock
    ? JSON.stringify({ qty })
    : 'window.__hydratedQty = ' + qty + ';';
  host.appendChild(dataScript);

  let parsedQty = null;
  let jsonParseSucceeded = false;
  try {
    const parsed = JSON.parse(dataScript.textContent);
    parsedQty = parsed.qty;
    jsonParseSucceeded = true;
  } catch {
    jsonParseSucceeded = false;
  }

  return {
    scriptExecutedAtBoot: window.__ran,
    parsedQty,
    jsonParseSucceeded,
  };
};
`,
  },
  params: {
    qty: {
      kind: 'range',
      label: 'Serialized Quantity',
      min: 1,
      max: 10,
      step: 3,
      default: 1,
    },
  },
  variants: {
    treatment: {
      label: 'Embed state in script type="application/json" block',
      js: 'window.__useDataBlock = true;',
    },
    control: {
      label: 'Embed state in executable script type="text/javascript"',
      js: 'window.__useDataBlock = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useDataBlock = true;',
  },
  observe: async (ctx) => {
    const qty = typeof ctx.params.qty === 'number' ? ctx.params.qty : 1;
    const runner = (
      ctx.win as unknown as {
        __run: (q: number) => {
          scriptExecutedAtBoot: boolean;
          parsedQty: number | null;
          jsonParseSucceeded: boolean;
        };
      }
    ).__run;
    return runner(qty);
  },
  expect: {
    'qty-1': {
      params: { qty: 1 },
      treatment: {
        scriptExecutedAtBoot: false,
        parsedQty: 1,
        jsonParseSucceeded: true,
      },
      control: {
        scriptExecutedAtBoot: true,
        parsedQty: null,
        jsonParseSucceeded: false,
      },
    },
    'qty-7': {
      params: { qty: 7 },
      treatment: {
        scriptExecutedAtBoot: false,
        parsedQty: 7,
        jsonParseSucceeded: true,
      },
      control: {
        scriptExecutedAtBoot: true,
        parsedQty: null,
        jsonParseSucceeded: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
