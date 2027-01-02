import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'mutation-observer-disconnect-drops-pending',
  title: 'disconnect() discards queued MutationRecords before microtask',
  question:
    'Does calling disconnect() after synchronous DOM mutations clear pending records so the callback never fires?',
  kind: 'fixture',
  fixture: {
    html: '<div id="box" data-state="init"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (attributeWrites) => {
  return new Promise((resolve) => {
    const box = document.getElementById('box');
    box.setAttribute('data-state', 'init');
    let callbackInvocations = 0;
    let deliveredRecords = 0;

    const observer = new MutationObserver((records) => {
      callbackInvocations += 1;
      deliveredRecords += records.length;
    });
    observer.observe(box, { attributes: true, attributeFilter: ['data-state'] });

    for (let i = 1; i <= attributeWrites; i += 1) {
      box.setAttribute('data-state', 'step-' + i);
    }

    if (window.__stayConnected !== true) {
      observer.disconnect();
    }

    setTimeout(() => {
      observer.disconnect();
      resolve({
        attributeWrites,
        callbackInvocations,
        deliveredRecords,
      });
    }, 0);
  });
};
`,
  },
  params: {
    attributeWrites: {
      kind: 'range',
      label: 'Attribute Writes',
      min: 2,
      max: 6,
      step: 2,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Keep observer connected until microtask flushes',
      js: 'window.__stayConnected = true;',
    },
    control: {
      label: 'Call disconnect() synchronously after mutations',
      js: 'window.__stayConnected = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__stayConnected = true;',
  },
  observe: async (ctx) => {
    const attributeWrites =
      typeof ctx.params.attributeWrites === 'number' ? ctx.params.attributeWrites : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          attributeWrites: number;
          callbackInvocations: number;
          deliveredRecords: number;
        }>;
      }
    ).__run;
    return await runner(attributeWrites);
  },
  expect: {
    'disconnect-after-2-writes': {
      params: { attributeWrites: 2 },
      treatment: {
        attributeWrites: 2,
        callbackInvocations: 1,
        deliveredRecords: 2,
      },
      control: {
        attributeWrites: 2,
        callbackInvocations: 0,
        deliveredRecords: 0,
      },
    },
    'disconnect-after-4-writes': {
      params: { attributeWrites: 4 },
      treatment: {
        attributeWrites: 4,
        callbackInvocations: 1,
        deliveredRecords: 4,
      },
      control: {
        attributeWrites: 4,
        callbackInvocations: 0,
        deliveredRecords: 0,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
