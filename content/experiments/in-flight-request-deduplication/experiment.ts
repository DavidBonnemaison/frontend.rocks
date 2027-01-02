import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'in-flight-request-deduplication',
  title: 'Concurrent In-Flight Request Deduplication',
  question: 'Does caching in-flight promises prevent redundant network requests when multiple components mount concurrently?',
  kind: 'fixture',
  params: {
    componentCount: {
      kind: 'range',
      label: 'Component Subscribers',
      min: 2,
      max: 6,
      step: 1,
      default: 2,
    },
  },
  fixture: {
    html: '<div id="app"></div>',
    css: '#app { font-family: sans-serif; display: flex; flex-direction: column; gap: 8px; } .component { padding: 8px; background: #e2e8f0; border-radius: 4px; }',
    js: `
window.__fetchCount = 0;
window.__mockFetch = async (url) => {
  window.__fetchCount++;
  await new Promise(resolve => setTimeout(resolve, 60));
  return { status: 200, data: 'payload-for-' + url };
};

window.__inFlightCache = new Map();
window.fetchData = async (url) => {
  /*@variant*/
};

window.mountComponents = async (count) => {
  const app = document.getElementById('app');
  app.innerHTML = '';
  const promises = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'component';
    el.id = 'cmp-' + i;
    el.textContent = 'Loading...';
    app.appendChild(el);
    promises.push((async () => {
      const res = await window.fetchData('/api/resource-123');
      el.textContent = 'Loaded: ' + res.data;
    })());
  }
  await Promise.all(promises);
};
`,
  },
  variants: {
    treatment: {
      label: 'In-flight promise deduplication enabled',
      js: `
  if (window.__inFlightCache.has(url)) {
    return window.__inFlightCache.get(url);
  }
  const promise = window.__mockFetch(url).finally(() => {
    window.__inFlightCache.delete(url);
  });
  window.__inFlightCache.set(url, promise);
  return promise;`,
    },
    control: {
      label: 'No deduplication (direct dispatch)',
      js: `
  return window.__mockFetch(url);`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__inFlightCache.set(url, promise);',
  },
  observe: async (ctx) => {
    const count = (ctx.params && typeof ctx.params.componentCount === 'number')
      ? ctx.params.componentCount
      : 2;
    const win = ctx.win as unknown as {
      __fetchCount: number;
      mountComponents: (c: number) => Promise<void>;
    };
    await win.mountComponents(count);
    await ctx.settle();
    return {
      dispatchedRequests: win.__fetchCount,
      componentsMounted: count,
    };
  },
  expect: {
    'deduplicate-simultaneous-mounts': {
      params: { componentCount: 2 },
      treatment: { dispatchedRequests: 1, componentsMounted: 2 },
      control: { dispatchedRequests: 2, componentsMounted: 2 },
    },
    'deduplicate-four-mounts': {
      params: { componentCount: 4 },
      treatment: { dispatchedRequests: 1, componentsMounted: 4 },
      control: { dispatchedRequests: 4, componentsMounted: 4 },
    },
  },
  viewport: { width: 640, height: 360 },
});
