import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'leader-election-handover-on-abort',
  title: 'Queued Web Lock contender promotes when leader releases via abort',
  question:
    'Does a queued Web Lock contender become leader after an AbortController resolves the current leader promise?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__runLeaderHandover = async () => {
  const ac = new AbortController();
  let firstAcquired = false;
  let secondBecameLeader = false;
  let signalFirstAcquired = null;
  const firstAcquiredPromise = new Promise((resolve) => {
    signalFirstAcquired = resolve;
  });

  const p1 = navigator.locks.request('handover-lock', async () => {
    firstAcquired = true;
    signalFirstAcquired();
    await new Promise((resolve) => {
      ac.signal.addEventListener('abort', () => resolve(), { once: true });
    });
  });

  await firstAcquiredPromise;

  const q2Ac = new AbortController();
  const p2 = navigator.locks
    .request('handover-lock', { signal: q2Ac.signal }, async (lock) => {
      if (lock) {
        secondBecameLeader = true;
      }
    })
    .catch(() => {});

  let triggerHandover = false;
  /*@variant*/
  if (triggerHandover) {
    ac.abort();
    await p2;
  } else {
    await new Promise((resolve) => setTimeout(resolve, 40));
    q2Ac.abort();
    await p2;
    ac.abort();
  }
  await p1;
  return { firstAcquired, secondBecameLeader };
};`,
  },
  variants: {
    treatment: {
      label: 'AbortController resolves held leader promise to trigger handover',
      js: `triggerHandover = true;`,
    },
    control: {
      label: 'Keep leader promise unresolved while queued contender waits',
      js: `triggerHandover = false;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'triggerHandover = true;',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runLeaderHandover: () => Promise<{ firstAcquired: boolean; secondBecameLeader: boolean }>;
      }
    ).__runLeaderHandover;
    return await runner();
  },
  expect: {
    'leader-handover-on-abort': {
      treatment: {
        firstAcquired: true,
        secondBecameLeader: true,
      },
      control: {
        firstAcquired: true,
        secondBecameLeader: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
