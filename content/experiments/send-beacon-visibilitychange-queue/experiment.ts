import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'send-beacon-visibilitychange-queue',
  title: 'navigator.sendBeacon queues telemetry successfully during visibilitychange',
  question: 'Does navigator.sendBeacon reliably schedule transmission during visibilitychange without throwing or returning false?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">idle</div>',
    css: 'body { font-family: sans-serif; padding: 20px; }',
    js: `
window.__telemetryResult = null;
const onVisibilityChange = () => {
  /*@variant*/
};
document.addEventListener('visibilitychange', onVisibilityChange);
`,
  },
  variants: {
    treatment: {
      label: 'Send beacon on hidden visibilitychange',
      js: `
if (document.visibilityState === 'hidden') {
  const payload = JSON.stringify({ event: 'page_hidden', time: 1000 });
  const queued = navigator.sendBeacon('/beacon-sink', payload);
  window.__telemetryResult = { queued, state: document.visibilityState };
}
`,
    },
    control: {
      label: 'No beacon queued on hidden visibilitychange',
      js: `
if (document.visibilityState === 'hidden') {
  window.__telemetryResult = { queued: false, state: document.visibilityState };
}
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'const queued = navigator.sendBeacon(\x27/beacon-sink\x27, payload);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as Window & typeof globalThis & {
      __telemetryResult?: { queued?: boolean; state?: string } | null;
    };
    const doc = ctx.doc;
    win.Object.defineProperty(doc, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    doc.dispatchEvent(new win.Event('visibilitychange'));
    await ctx.settle();
    const res = win.__telemetryResult || { queued: false, state: 'unknown' };
    return {
      queued: Boolean(res.queued),
      visibilityState: String(res.state ?? 'unknown'),
    };
  },
  expect: {
    'beacon-queued-on-hidden': {
      treatment: { queued: true, visibilityState: 'hidden' },
      control: { queued: false, visibilityState: 'hidden' },
    },
  },
  viewport: { width: 640, height: 360 },
});
