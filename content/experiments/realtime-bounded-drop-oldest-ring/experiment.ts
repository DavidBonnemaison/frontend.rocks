import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'realtime-bounded-drop-oldest-ring',
  title: 'Bounded drop-oldest ring buffer caps queue length at maxSize',
  question:
    'Does a bounded ring buffer (maxSize: 4) drop oldest frames so 12 pushes retain only the newest 4, while an unbounded queue grows to length 12?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><span id="len">0</span>:<span id="items"></span></div>',
    css: 'body { margin: 0; font-family: monospace; font-size: 13px; padding: 12px; }',
    js: `
window.__run = (maxSize, incomingCount) => {
  const lenEl = document.getElementById('len');
  const itemsEl = document.getElementById('items');
  const buffer = [];
  let droppedCount = 0;

  const enqueue = (frame) => {
    if (window.__boundedRing) {
      if (buffer.length >= maxSize) {
        buffer.shift();
        droppedCount += 1;
      }
      buffer.push(frame);
    } else {
      buffer.push(frame);
    }
  };

  for (let i = 1; i <= incomingCount; i++) {
    enqueue('m' + i);
  }

  if (lenEl) lenEl.textContent = String(buffer.length);
  if (itemsEl) itemsEl.textContent = buffer.join(',');

  return {
    incomingCount,
    maxSize,
    length: buffer.length,
    droppedCount,
    retained: buffer.slice(),
    oldestRetained: buffer[0] ?? null,
    newestRetained: buffer[buffer.length - 1] ?? null,
    domLength: Number(lenEl ? lenEl.textContent : 0),
  };
};`,
  },
  params: {
    maxSize: {
      kind: 'range',
      label: 'Ring maxSize',
      min: 2,
      max: 8,
      step: 2,
      default: 4,
    },
    incomingCount: {
      kind: 'range',
      label: 'Incoming frames',
      min: 6,
      max: 18,
      step: 6,
      default: 12,
    },
  },
  variants: {
    treatment: {
      label: 'Bounded ring buffer dropping oldest frames past maxSize',
      js: 'window.__boundedRing = true;',
    },
    control: {
      label: 'Unbounded array queue retaining every incoming frame',
      js: 'window.__boundedRing = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__boundedRing = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const maxSize = typeof ctx.params.maxSize === 'number' ? ctx.params.maxSize : 4;
    const incomingCount =
      typeof ctx.params.incomingCount === 'number' ? ctx.params.incomingCount : 12;
    const runner = (
      ctx.win as unknown as {
        __run: (
          maxSize: number,
          incomingCount: number
        ) => {
          incomingCount: number;
          maxSize: number;
          length: number;
          droppedCount: number;
          retained: string[];
          oldestRetained: string | null;
          newestRetained: string | null;
          domLength: number;
        };
      }
    ).__run;
    return runner(maxSize, incomingCount);
  },
  expect: {
    'ring-cap-4-of-12': {
      params: { maxSize: 4, incomingCount: 12 },
      treatment: {
        incomingCount: 12,
        maxSize: 4,
        length: 4,
        droppedCount: 8,
        retained: ['m9', 'm10', 'm11', 'm12'],
        oldestRetained: 'm9',
        newestRetained: 'm12',
        domLength: 4,
      },
      control: {
        incomingCount: 12,
        maxSize: 4,
        length: 12,
        droppedCount: 0,
        retained: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12'],
        oldestRetained: 'm1',
        newestRetained: 'm12',
        domLength: 12,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
