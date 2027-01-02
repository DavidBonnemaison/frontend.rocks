import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'sw-registration-scope-state-lifecycle',
  title: 'Service worker registration populates worker state and active registration',
  question:
    'Does navigator.serviceWorker.register("./sw.js") populate a ServiceWorkerRegistration with an installing, waiting, or active worker?',
  kind: 'fixture',
  host: 'origin',
  serviceWorker: `
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
`,
  fixture: {
    html: `<div id="sw-status">ready</div>`,
    js: `
window.__runSWTest = async () => {
  if (!('serviceWorker' in navigator)) {
    return { supported: false, hasWorker: false, hasScope: false };
  }
  /*@variant*/
  if (!reg) {
    return { supported: true, hasWorker: false, hasScope: false };
  }
  const hasWorker = !!(reg.installing || reg.waiting || reg.active);
  const hasScope = typeof reg.scope === 'string' && reg.scope.length > 0;
  await reg.unregister();
  return {
    supported: true,
    hasWorker,
    hasScope,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Register ./sw.js with scope ./',
      js: `const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });`,
    },
    control: {
      label: 'Skip service worker registration',
      js: `const reg = null;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `await navigator.serviceWorker.register('./sw.js', { scope: './' })`,
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runSWTest: () => Promise<{ supported: boolean; hasWorker: boolean; hasScope: boolean }>;
      }
    ).__runSWTest;
    return await runner();
  },
  expect: {
    'sw-registration-scope-state': {
      treatment: {
        supported: true,
        hasWorker: true,
        hasScope: true,
      },
      control: {
        supported: true,
        hasWorker: false,
        hasScope: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
