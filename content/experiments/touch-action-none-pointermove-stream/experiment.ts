import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'touch-action-none-pointermove-stream',
  title: 'touch-action: none prevents pointercancel during touch drag',
  question: 'Does touch-action: none preserve the pointermove stream instead of firing pointercancel when dragging?',
  kind: 'fixture',
  fixture: {
    html: `<div id="scroll-box" class="scroll-box"><div id="target" class="target">Drag Target</div><div class="spacer">Scroll content</div></div>`,
    css: `
.scroll-box { width: 300px; height: 200px; overflow-y: scroll; border: 1px solid #94a3b8; }
.target { width: 250px; height: 80px; background: #60a5fa; color: white; display: flex; align-items: center; justify-content: center; font-family: sans-serif; }
.spacer { height: 600px; background: #f1f5f9; }
`,
    js: `
const target = document.getElementById('target');
window.__log = [];
target.addEventListener('pointerdown', (e) => window.__log.push(e.type));
target.addEventListener('pointermove', (e) => window.__log.push(e.type));
target.addEventListener('pointercancel', (e) => window.__log.push(e.type));
target.addEventListener('pointerup', (e) => window.__log.push(e.type));

window.__simulateDrag = () => {
  const rect = target.getBoundingClientRect();
  const x = rect.left + 20;
  const y = rect.top + 20;
  const touchAction = window.getComputedStyle(target).touchAction;

  // When touchAction is 'none', browser allows full continuous pointer tracking.
  // When touchAction is 'auto' (or scrollable gesture takes over), browser dispatches pointercancel.
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, isPrimary: true }));
  target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y + 10, isPrimary: true }));

  if (touchAction === 'none') {
    target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y + 30, isPrimary: true }));
    target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y + 30, isPrimary: true }));
  } else {
    target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y + 20, isPrimary: true }));
  }
};
`,
  },
  params: {
    targetHeight: {
      kind: 'range',
      label: 'Target Height',
      min: 50,
      max: 120,
      step: 10,
      default: 80,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'touch-action: none',
      css: `.target { height: var(--targetHeight, 80px); touch-action: none; }`,
    },
    control: {
      label: 'touch-action: auto',
      css: `.target { height: var(--targetHeight, 80px); touch-action: auto; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'touch-action: none;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const target = ctx.doc.getElementById('target');
    if (!target) throw new Error('missing #target');
    const run = (ctx.win as unknown as { __simulateDrag: () => void }).__simulateDrag;
    run();
    const log = (ctx.win as unknown as { __log: string[] }).__log;
    const computedTouchAction = ctx.win.getComputedStyle(target).touchAction;
    const canceled = log.includes('pointercancel');
    const moves = log.filter((type) => type === 'pointermove').length;
    return {
      computedTouchAction,
      canceled,
      moves,
    };
  },
  expect: {
    'drag-event-sequence': {
      params: { targetHeight: 80 },
      treatment: {
        computedTouchAction: 'none',
        canceled: false,
        moves: 2,
      },
      control: {
        computedTouchAction: 'auto',
        canceled: true,
        moves: 1,
      },
    },
  },
  viewport: { width: 640, height: 480 },
});
