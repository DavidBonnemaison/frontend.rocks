import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'event-loop-microtask-before-raf',
  title: 'Microtasks run before requestAnimationFrame in same frame',
  question:
    'Does a microtask queued during a task execute before a requestAnimationFrame callback registered in the same task?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage">Microtask vs requestAnimationFrame trace</div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = () => {
  return new Promise((resolve) => {
    const stage = document.getElementById('stage');
    if (!stage) throw new Error('missing stage');
    const sequence = ['sync-start'];
    let settled = false;
    const hasScheduler = typeof window.__scheduleCallback === 'function';
    const targetCount = hasScheduler ? 4 : 3;

    const maybeFinish = () => {
      if (!settled && sequence.length >= targetCount) {
        settled = true;
        const cbIdx = sequence.indexOf('callback');
        const rafIdx = sequence.indexOf('raf');
        stage.textContent = sequence.join(' -> ');
        resolve({
          sequence,
          callbackBeforeRaf: cbIdx !== -1 && rafIdx !== -1 && cbIdx < rafIdx,
        });
      }
    };

    requestAnimationFrame(() => {
      sequence.push('raf');
      maybeFinish();
    });

    if (hasScheduler) {
      window.__scheduleCallback(() => {
        sequence.push('callback');
        maybeFinish();
      });
    }

    sequence.push('sync-end');
  });
};
`,
  },
  variants: {
    treatment: {
      label: 'Scheduled with queueMicrotask',
      js: 'window.__scheduleCallback = (cb) => queueMicrotask(cb);',
    },
    control: {
      label: 'Scheduled with a second requestAnimationFrame',
      js: 'window.__scheduleCallback = (cb) => requestAnimationFrame(cb);',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__scheduleCallback = (cb) => queueMicrotask(cb);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const runner = (
      ctx.win as unknown as {
        __run: () => Promise<{ sequence: string[]; callbackBeforeRaf: boolean }>;
      }
    ).__run;
    return await runner();
  },
  expect: {
    'microtask-runs-before-raf': {
      treatment: {
        sequence: ['sync-start', 'sync-end', 'callback', 'raf'],
        callbackBeforeRaf: true,
      },
      control: {
        sequence: ['sync-start', 'sync-end', 'raf', 'callback'],
        callbackBeforeRaf: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
