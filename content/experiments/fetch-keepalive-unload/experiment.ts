import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fetch-keepalive-unload',
  title: 'fetch keepalive option during page unload',
  question: 'Does fetch with keepalive survive page destruction while fetch without keepalive gets rejected or aborted?',
  kind: 'fixture',
  host: 'origin',
  params: {
    useKeepalive: {
      kind: 'toggle',
      label: 'Enable keepalive flag',
      default: true,
    },
  },
  fixture: {
    html: '<div id="status">idle</div><iframe id="subframe" style="width:100px;height:100px;"></iframe>',
    css: '#status { font-family: monospace; padding: 12px; }',
    js: `
window.__testUnloadFetch = (useKeepalive) => {
  return new Promise((resolve) => {
    const frame = document.getElementById('subframe');
    frame.srcdoc = '<!DOCTYPE html><html><body>frame</body></html>';
    frame.onload = () => {
      const frameWin = frame.contentWindow;
      let fetchError = null;
      let initiated = false;
      try {
        /*@variant*/
      } catch (err) {
        fetchError = String(err);
      }
      // Unload/destroy the document execution context immediately
      frame.remove();
      setTimeout(() => {
        resolve({ initiated, fetchError });
      }, 50);
    };
  });
};
`,
  },
  variants: {
    treatment: {
      label: 'Fetch with keepalive',
      js: `
const p = frameWin.fetch('/data.json', { keepalive: true });
initiated = true;
p.catch((err) => { fetchError = err ? err.name : 'Error'; });
`,
    },
    control: {
      label: 'Fetch without keepalive',
      js: `
const p = frameWin.fetch('/data.json', { keepalive: false });
initiated = true;
p.catch((err) => { fetchError = err ? err.name : 'Error'; });
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'keepalive: true',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const testFn = (ctx.win as unknown as { __testUnloadFetch: (k: boolean) => Promise<{ initiated: boolean; fetchError: string | null }> }).__testUnloadFetch;
    const result = await testFn(Boolean(ctx.params.useKeepalive));
    return {
      initiated: result.initiated,
      survivedUnload: result.fetchError === null,
    };
  },
  expect: {
    'keepalive-survives-frame-destruction': {
      params: { useKeepalive: true },
      treatment: { initiated: true, survivedUnload: true },
      control: { initiated: true, survivedUnload: false },
    },
  },
  viewport: { width: 640, height: 360 },
});
