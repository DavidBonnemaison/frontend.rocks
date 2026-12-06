import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'web-locks-if-available-contention',
  title: 'Web Locks ifAvailable returns null immediately when lock is held',
  question:
    'Does navigator.locks.request() with { ifAvailable: true } invoke the callback with null immediately while a held lock blocks queued requests until release?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__runWebLocks = async () => {
  let firstGrant = false;
  let secondResult = 'pending';
  let queuedPromise = null;
  /*@variant*/
  await navigator.locks.request('demo-lock', async (lock1) => {
    firstGrant = lock1 !== null;
    if (useIfAvailable) {
      await navigator.locks.request('demo-lock', { ifAvailable: true }, async (lock2) => {
        secondResult = lock2 === null ? 'null-received' : 'lock-granted';
      });
    } else {
      queuedPromise = navigator.locks.request('demo-lock', async (lock3) => {
        secondResult = lock3 !== null ? 'wait-and-granted' : 'null-received';
      });
    }
  });
  if (queuedPromise) {
    await queuedPromise;
  }
  return { firstGrant, secondResult };
};`,
  },
  variants: {
    treatment: {
      label: 'Request contested lock with ifAvailable: true',
      js: `const useIfAvailable = true;`,
    },
    control: {
      label: 'Request contested lock without ifAvailable (queues until release)',
      js: `const useIfAvailable = false;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'true',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runWebLocks: () => Promise<{ firstGrant: boolean; secondResult: string }>;
      }
    ).__runWebLocks;
    return await runner();
  },
  expect: {
    'web-locks-if-available': {
      treatment: {
        firstGrant: true,
        secondResult: 'null-received',
      },
      control: {
        firstGrant: true,
        secondResult: 'wait-and-granted',
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
