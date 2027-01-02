import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'realtime-frame-coalescing-buffer',
  title: 'Latest-value coalescing queue collapses burst frames into one render',
  question:
    'Does a latest-value coalescing queue flush 50 microtask updates in 1 render call with the newest value while an uncoalesced array queue renders all 50?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><span id="renders">0</span>:<span id="latest">none</span></div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = (burstSize) => {
  return new Promise((resolve) => {
    const rendersEl = document.getElementById('renders');
    const latestEl = document.getElementById('latest');
    let renderCalls = 0;
    let latestValue = null;
    let latestSlot = null;
    let scheduled = false;
    const queue = [];

    const render = (val) => {
      renderCalls += 1;
      latestValue = val;
      if (rendersEl) rendersEl.textContent = String(renderCalls);
      if (latestEl) latestEl.textContent = String(val);
    };

    const flush = () => {
      scheduled = false;
      if (window.__coalesce) {
        if (latestSlot !== null) {
          const val = latestSlot;
          latestSlot = null;
          render(val);
        }
      } else {
        while (queue.length > 0) {
          render(queue.shift());
        }
      }
      resolve({
        burstSize,
        renderCalls,
        latestValue,
        domRenders: Number(rendersEl ? rendersEl.textContent : 0),
        domLatest: latestEl ? latestEl.textContent : null,
      });
    };

    const pushFrame = (val) => {
      if (window.__coalesce) {
        latestSlot = val;
      } else {
        queue.push(val);
      }
      if (!scheduled) {
        scheduled = true;
        setTimeout(flush, 0);
      }
    };

    Promise.resolve().then(() => {
      for (let i = 1; i <= burstSize; i++) {
        pushFrame('f' + i);
      }
    });
  });
};`,
  },
  params: {
    burstSize: {
      kind: 'range',
      label: 'Burst updates',
      min: 25,
      max: 50,
      step: 25,
      default: 50,
    },
  },
  variants: {
    treatment: {
      label: 'Coalesce burst into latest-value slot before render',
      js: 'window.__coalesce = true;',
    },
    control: {
      label: 'Buffer every update in uncoalesced array queue',
      js: 'window.__coalesce = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__coalesce = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const burstSize = typeof ctx.params.burstSize === 'number' ? ctx.params.burstSize : 50;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          burstSize: number;
          renderCalls: number;
          latestValue: string | null;
          domRenders: number;
          domLatest: string | null;
        }>;
      }
    ).__run;
    return await runner(burstSize);
  },
  expect: {
    'burst-50': {
      params: { burstSize: 50 },
      treatment: {
        burstSize: 50,
        renderCalls: 1,
        latestValue: 'f50',
        domRenders: 1,
        domLatest: 'f50',
      },
      control: {
        burstSize: 50,
        renderCalls: 50,
        latestValue: 'f50',
        domRenders: 50,
        domLatest: 'f50',
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
