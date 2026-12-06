import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'resumable-delegation-zero-boot-listeners',
  title: 'Root delegation uses 1 boot listener vs N eager hydration listeners',
  question:
    'Does root event delegation attach 1 listener at boot and parse state lazily on click versus N eager listeners?',
  kind: 'fixture',
  fixture: {
    html: '<div id="app"></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #app { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px; }',
    js: `
window.__run = (buttonCount) => {
  const app = document.getElementById('app');
  app.innerHTML = '';

  const buttons = [];
  for (let i = 0; i < buttonCount; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Item ' + i;
    btn.setAttribute('data-action', 'inc');
    btn.setAttribute('data-state', JSON.stringify({ count: i }));
    app.appendChild(btn);
    buttons.push(btn);
  }

  let bootListenerCount = 0;
  let bootParsedCount = 0;
  let clickParsedCount = 0;
  let clickedNextCount = null;
  let rootHandler = null;

  if (window.__useResumable) {
    rootHandler = (event) => {
      const target = event.target;
      const btn = target && target.closest ? target.closest('[data-action="inc"]') : null;
      if (!btn) return;
      const state = JSON.parse(btn.getAttribute('data-state'));
      clickParsedCount += 1;
      state.count += 1;
      btn.setAttribute('data-state', JSON.stringify(state));
      clickedNextCount = state.count;
    };
    document.addEventListener('click', rootHandler);
    bootListenerCount = 1;
  } else {
    for (const btn of buttons) {
      const state = JSON.parse(btn.getAttribute('data-state'));
      bootParsedCount += 1;
      btn.addEventListener('click', () => {
        state.count += 1;
        btn.setAttribute('data-state', JSON.stringify(state));
        clickedNextCount = state.count;
      });
      bootListenerCount += 1;
    }
  }

  buttons[2].click();

  if (rootHandler) {
    document.removeEventListener('click', rootHandler);
  }

  return {
    buttonCount,
    bootListenerCount,
    bootParsedCount,
    clickParsedCount,
    clickedNextCount,
  };
};
`,
  },
  params: {
    buttonCount: {
      kind: 'range',
      label: 'Rendered Buttons',
      min: 5,
      max: 25,
      step: 5,
      default: 5,
    },
  },
  variants: {
    treatment: {
      label: 'Single root delegated listener with lazy state parse',
      js: 'window.__useResumable = true;',
    },
    control: {
      label: 'Eager per-button listeners parsing all state upfront',
      js: 'window.__useResumable = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useResumable = true;',
  },
  observe: async (ctx) => {
    const buttonCount = typeof ctx.params.buttonCount === 'number' ? ctx.params.buttonCount : 5;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          buttonCount: number;
          bootListenerCount: number;
          bootParsedCount: number;
          clickParsedCount: number;
          clickedNextCount: number | null;
        };
      }
    ).__run;
    return runner(buttonCount);
  },
  expect: {
    'buttons-5': {
      params: { buttonCount: 5 },
      treatment: {
        buttonCount: 5,
        bootListenerCount: 1,
        bootParsedCount: 0,
        clickParsedCount: 1,
        clickedNextCount: 3,
      },
      control: {
        buttonCount: 5,
        bootListenerCount: 5,
        bootParsedCount: 5,
        clickParsedCount: 0,
        clickedNextCount: 3,
      },
    },
    'buttons-20': {
      params: { buttonCount: 20 },
      treatment: {
        buttonCount: 20,
        bootListenerCount: 1,
        bootParsedCount: 0,
        clickParsedCount: 1,
        clickedNextCount: 3,
      },
      control: {
        buttonCount: 20,
        bootListenerCount: 20,
        bootParsedCount: 20,
        clickParsedCount: 0,
        clickedNextCount: 3,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
