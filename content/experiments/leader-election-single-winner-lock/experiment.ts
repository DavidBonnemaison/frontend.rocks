import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'leader-election-single-winner-lock',
  title: 'Web Locks ifAvailable elects one leader and puts contender on standby',
  question:
    'Does requesting an exclusive Web Lock with ifAvailable: true elect one leader while a concurrent contender receives null?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__runLeaderElection = async () => {
  let electedCount = 0;
  let standbyCount = 0;
  let useLeaderLock = false;
  /*@variant*/
  if (useLeaderLock) {
    let releaseLeader = null;
    const leaderGate = new Promise((resolve) => {
      releaseLeader = resolve;
    });
    const p1 = navigator.locks.request('leader-slot', { ifAvailable: true }, async (lock) => {
      if (lock) {
        electedCount += 1;
        await leaderGate;
      } else {
        standbyCount += 1;
      }
    });
    const p2 = navigator.locks.request('leader-slot', { ifAvailable: true }, async (lock) => {
      if (lock) {
        electedCount += 1;
      } else {
        standbyCount += 1;
      }
    });
    await p2;
    releaseLeader();
    await p1;
  } else {
    const electWithoutLock = async () => {
      electedCount += 1;
    };
    await Promise.all([electWithoutLock(), electWithoutLock()]);
  }
  return { electedCount, standbyCount };
};`,
  },
  variants: {
    treatment: {
      label: 'Elect leader via exclusive navigator.locks.request with ifAvailable',
      js: `useLeaderLock = true;`,
    },
    control: {
      label: 'Run two concurrent contenders without Web Locks coordination',
      js: `useLeaderLock = false;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'useLeaderLock = true;',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runLeaderElection: () => Promise<{ electedCount: number; standbyCount: number }>;
      }
    ).__runLeaderElection;
    return await runner();
  },
  expect: {
    'single-winner-election': {
      treatment: {
        electedCount: 1,
        standbyCount: 1,
      },
      control: {
        electedCount: 2,
        standbyCount: 0,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
