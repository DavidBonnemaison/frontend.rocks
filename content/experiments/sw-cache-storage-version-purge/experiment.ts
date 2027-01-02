import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'sw-cache-storage-version-purge',
  title: 'CacheStorage version purge deletes stale buckets',
  question:
    'Does iterating caches.keys() to delete stale v1 buckets remove old cached responses while preserving v2 responses?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="cache-status">ready</div>`,
    js: `
window.__runCacheTest = async () => {
  if (!('caches' in window)) {
    return { supported: false, hasV1AfterPurge: false, hasV2AfterPurge: false, cachedText: null };
  }
  const v1 = 'v1-test-cache';
  const v2 = 'v2-test-cache';
  const c1 = await caches.open(v1);
  await c1.put('/test-resource', new Response('old-data'));
  const c2 = await caches.open(v2);
  await c2.put('/test-resource', new Response('new-data'));
  const keysBefore = await caches.keys();
  /*@variant*/
  const keysAfter = await caches.keys();
  const hasV1 = keysAfter.includes(v1);
  const hasV2 = keysAfter.includes(v2);
  const matchRes = await caches.match('/test-resource');
  const textRes = matchRes ? await matchRes.text() : null;
  await caches.delete(v1);
  await caches.delete(v2);
  return {
    supported: true,
    hasV1AfterPurge: hasV1,
    hasV2AfterPurge: hasV2,
    cachedText: textRes,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Purge stale v1 bucket after opening v2',
      js: `for (const key of keysBefore) { if (key === v1) { await caches.delete(key); } }`,
    },
    control: {
      label: 'Keep stale v1 bucket alongside v2',
      js: `/* no purge */`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'await caches.delete(key);',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runCacheTest: () => Promise<{
          supported: boolean;
          hasV1AfterPurge: boolean;
          hasV2AfterPurge: boolean;
          cachedText: string | null;
        }>;
      }
    ).__runCacheTest;
    return await runner();
  },
  expect: {
    'sw-cache-version-purge': {
      treatment: {
        supported: true,
        hasV1AfterPurge: false,
        hasV2AfterPurge: true,
        cachedText: 'new-data',
      },
      control: {
        supported: true,
        hasV1AfterPurge: true,
        hasV2AfterPurge: true,
        cachedText: 'old-data',
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
