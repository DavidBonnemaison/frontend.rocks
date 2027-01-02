import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'roving-tabindex-arrow-navigation',
  title: 'Roving tabindex moves focus on Arrow keys while maintaining a single Tab stop',
  question: 'Does navigating toolbar items via ArrowRight update activeElement and roving tabindex without creating native tab stops for siblings?',
  kind: 'fixture',
  fixture: {
    html: `<div role="toolbar" id="toolbar">
  <button id="btn-0" tabindex="0">Item 1</button>
  <button id="btn-1" tabindex="-1">Item 2</button>
  <button id="btn-2" tabindex="-1">Item 3</button>
</div>
<button id="outside-btn">Outside</button>`,
    css: `
button { margin: 4px; padding: 8px 12px; font-size: 14px; }
button:focus { outline: 2px solid blue; }
`,
    js: `
const toolbar = document.getElementById('toolbar');
const buttons = Array.from(toolbar.querySelectorAll('button'));

/*@variant*/
`
  },
  params: {
    arrowSteps: {
      kind: 'range',
      label: 'ArrowRight key presses',
      min: 1,
      max: 2,
      step: 1,
      default: 1
    }
  },
  variants: {
    treatment: {
      label: 'Roving tabindex keydown listener enabled',
      js: `
toolbar.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight') return;
  e.preventDefault();
  const activeIdx = buttons.indexOf(document.activeElement);
  if (activeIdx !== -1 && activeIdx < buttons.length - 1) {
    buttons[activeIdx].tabIndex = -1;
    buttons[activeIdx + 1].tabIndex = 0;
    buttons[activeIdx + 1].focus();
  }
});`
    },
    control: {
      label: 'No arrow navigation handler',
      js: `
// ArrowRight navigation not implemented`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'buttons[activeIdx + 1].focus();'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const steps = Number((ctx.params && ctx.params.arrowSteps) || 1);
    const btn0 = ctx.doc.getElementById('btn-0');
    const btn1 = ctx.doc.getElementById('btn-1');
    const btn2 = ctx.doc.getElementById('btn-2');
    const toolbar = ctx.doc.getElementById('toolbar');
    if (!btn0 || !btn1 || !btn2 || !toolbar) throw new Error('Missing elements');

    btn0.focus();

    for (let i = 0; i < steps; i++) {
      const active = ctx.doc.activeElement;
      if (!active) break;
      const win = ctx.win as Window & typeof globalThis;
      active.dispatchEvent(
        new win.KeyboardEvent('keydown', {
          key: 'ArrowRight',
          code: 'ArrowRight',
          bubbles: true,
          cancelable: true
        })
      );
    }

    await ctx.settle();

    const activeId = ctx.doc.activeElement ? ctx.doc.activeElement.id : null;
    const tabIndices = [btn0.tabIndex, btn1.tabIndex, btn2.tabIndex];
    const tabStops = [btn0, btn1, btn2].filter((el) => el.tabIndex >= 0).length;

    return {
      activeId,
      tabIndices,
      tabStops
    };
  },
  expect: {
    'arrow-press-one-step': {
      params: { arrowSteps: 1 },
      treatment: {
        activeId: 'btn-1',
        tabIndices: [-1, 0, -1],
        tabStops: 1
      },
      control: {
        activeId: 'btn-0',
        tabIndices: [0, -1, -1],
        tabStops: 1
      }
    },
    'arrow-press-two-steps': {
      params: { arrowSteps: 2 },
      treatment: {
        activeId: 'btn-2',
        tabIndices: [-1, -1, 0],
        tabStops: 1
      },
      control: {
        activeId: 'btn-0',
        tabIndices: [0, -1, -1],
        tabStops: 1
      }
    }
  },
  viewport: { width: 640, height: 360 }
});
