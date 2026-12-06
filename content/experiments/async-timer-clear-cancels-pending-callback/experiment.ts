import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'async-timer-clear-cancels-pending-callback',
  title: 'clearTimeout cancels a pending timer task before it runs',
  question:
    'Does calling clearTimeout cancel a scheduled setTimeout callback while leaving uncancelled timers to run?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage">Timer cancellation trace</div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = (delayMs) => {
  return new Promise((resolve) => {
    const stage = document.getElementById('stage');
    const fired = [];

    const idA = setTimeout(() => {
      fired.push('cancelled-timer');
    }, delayMs);

    /*@variant*/

    setTimeout(() => {
      fired.push('kept-timer');
    }, delayMs);

    setTimeout(() => {
      const result = {
        fired,
        cancelledRan: fired.includes('cancelled-timer'),
        keptRan: fired.includes('kept-timer'),
      };
      if (stage) stage.textContent = JSON.stringify(result);
      resolve(result);
    }, delayMs + 30);
  });
};`,
  },
  params: {
    delayMs: {
      kind: 'range',
      label: 'Timer delay',
      min: 0,
      max: 30,
      step: 15,
      default: 15,
      unit: 'ms',
    },
  },
  variants: {
    treatment: {
      label: 'Call clearTimeout(idA) before timer expires',
      js: 'clearTimeout(idA);',
    },
    control: {
      label: 'Leave both scheduled timers uncancelled',
      js: 'void idA;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'clearTimeout(idA);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const delayMs = typeof ctx.params.delayMs === 'number' ? ctx.params.delayMs : 15;
    const runner = (
      ctx.win as unknown as {
        __run: (d: number) => Promise<{
          fired: string[];
          cancelledRan: boolean;
          keptRan: boolean;
        }>;
      }
    ).__run;
    return await runner(delayMs);
  },
  expect: {
    'clear-timeout-0ms': {
      params: { delayMs: 0 },
      treatment: {
        fired: ['kept-timer'],
        cancelledRan: false,
        keptRan: true,
      },
      control: {
        fired: ['cancelled-timer', 'kept-timer'],
        cancelledRan: true,
        keptRan: true,
      },
    },
    'clear-timeout-30ms': {
      params: { delayMs: 30 },
      treatment: {
        fired: ['kept-timer'],
        cancelledRan: false,
        keptRan: true,
      },
      control: {
        fired: ['cancelled-timer', 'kept-timer'],
        cancelledRan: true,
        keptRan: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
