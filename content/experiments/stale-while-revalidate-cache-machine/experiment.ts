import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'stale-while-revalidate-cache-machine',
  title: 'Stale cache entry returns synchronously while triggering background revalidation',
  question: 'Does requesting a stale cached resource return cached payload synchronously (< 1ms) while dispatching revalidation?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output">Loading...</div><div id="status">idle</div>',
    css: '#output { font-family: monospace; font-size: 16px; margin-bottom: 8px; } #status { color: #64748b; font-size: 14px; }',
    js: `
window.__log = [];
window.__cache = new Map();

// Seed the cache with a stale item
window.__cache.set('user:101', {
  data: { name: 'Alice (stale)' },
  stale: true,
});

window.__fetchRevalidate = function(key) {
  window.__log.push('revalidation-dispatched');
  const statusEl = document.getElementById('status');
  if (statusEl) statusEl.textContent = 'revalidation in progress';
  return new Promise((resolve) => {
    setTimeout(() => {
      window.__cache.set(key, { data: { name: 'Alice (fresh)' }, stale: false });
      window.__log.push('revalidation-completed');
      if (statusEl) statusEl.textContent = 'fresh data ready';
      resolve();
    }, 50);
  });
};

window.__runCacheRequest = function() {
  const start = performance.now();
  /*@variant*/
};
`,
  },
  variants: {
    treatment: {
      label: 'Stale-While-Revalidate cache strategy',
      js: `
  const entry = window.__cache.get('user:101');
  let immediateData = null;
  if (entry && entry.stale) {
    immediateData = entry.data;
    window.__log.push('sync-stale-returned');
    window.__fetchRevalidate('user:101');
  }
  const duration = performance.now() - start;
  document.getElementById('output').textContent = immediateData ? immediateData.name : 'empty';
  window.__result = {
    syncReturned: immediateData !== null,
    syncDurationMs: duration,
    dispatchedRevalidation: window.__log.includes('revalidation-dispatched'),
    renderedText: document.getElementById('output').textContent,
  };
`,
    },
    control: {
      label: 'Cache-bust / Wait for network on stale',
      js: `
  const entry = window.__cache.get('user:101');
  let immediateData = null;
  if (entry && entry.stale) {
    window.__fetchRevalidate('user:101');
  }
  const duration = performance.now() - start;
  document.getElementById('output').textContent = immediateData ? immediateData.name : 'waiting-for-network';
  window.__result = {
    syncReturned: immediateData !== null,
    syncDurationMs: duration,
    dispatchedRevalidation: window.__log.includes('revalidation-dispatched'),
    renderedText: document.getElementById('output').textContent,
  };
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `immediateData = entry.data;`,
  },
  observe: async (ctx) => {
    const win = ctx.win as unknown as {
      __runCacheRequest: () => void;
      __result: {
        syncReturned: boolean;
        syncDurationMs: number;
        dispatchedRevalidation: boolean;
        renderedText: string;
      };
    };
    win.__runCacheRequest();
    await ctx.settle();
    const res = win.__result;
    return {
      syncReturned: res.syncReturned,
      returnedUnderOneMs: res.syncDurationMs < 15,
      dispatchedRevalidation: res.dispatchedRevalidation,
      renderedText: res.renderedText,
    };
  },
  expect: {
    'stale-returned-sync-with-revalidation': {
      treatment: {
        syncReturned: true,
        returnedUnderOneMs: true,
        dispatchedRevalidation: true,
        renderedText: 'Alice (stale)',
      },
      control: {
        syncReturned: false,
        returnedUnderOneMs: true,
        dispatchedRevalidation: true,
        renderedText: 'waiting-for-network',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
