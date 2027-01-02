import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'router-click-guard-skips-modified-clicks',
  title: 'Router click guard preserves modified new-tab clicks',
  question:
    'Does guarding modifier keys preserve default navigation on modified clicks while intercepting plain primary clicks?',
  kind: 'fixture',
  fixture: {
    html: '<a id="nav-link" href="#settings">Settings</a>',
    css: 'body { margin: 0; font-family: sans-serif; } #nav-link { display: inline-block; padding: 8px; }',
    js: `
window.__run = (modifier) => {
  const link = document.getElementById('nav-link');
  let navigatedTo = null;

  const onClick = (e) => {
    if (window.__guardModifiers) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
    }
    e.preventDefault();
    navigatedTo = link.getAttribute('href');
  };

  link.addEventListener('click', onClick);

  const plainEvent = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    button: 0,
  });
  link.dispatchEvent(plainEvent);
  const plainDefaultPrevented = plainEvent.defaultPrevented;
  const plainNavigated = navigatedTo !== null;

  navigatedTo = null;
  const modEvent = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    button: 0,
    metaKey: modifier === 'metaKey',
    ctrlKey: modifier === 'ctrlKey',
  });
  link.dispatchEvent(modEvent);
  const modDefaultPrevented = modEvent.defaultPrevented;
  const modIntercepted = navigatedTo !== null;

  link.removeEventListener('click', onClick);

  return {
    modifier,
    plainDefaultPrevented,
    plainNavigated,
    modDefaultPrevented,
    modIntercepted,
  };
};
`,
  },
  params: {
    modifier: {
      kind: 'select',
      label: 'Modifier Key',
      options: ['metaKey', 'ctrlKey'],
      default: 'metaKey',
    },
  },
  variants: {
    treatment: {
      label: 'Skip preventDefault when button !== 0 or modifier key is held',
      js: 'window.__guardModifiers = true;',
    },
    control: {
      label: 'Call preventDefault unconditionally on all anchor click events',
      js: 'window.__guardModifiers = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__guardModifiers = true;',
  },
  observe: async (ctx) => {
    const modifier = typeof ctx.params.modifier === 'string' ? ctx.params.modifier : 'metaKey';
    const runner = (
      ctx.win as unknown as {
        __run: (m: string) => {
          modifier: string;
          plainDefaultPrevented: boolean;
          plainNavigated: boolean;
          modDefaultPrevented: boolean;
          modIntercepted: boolean;
        };
      }
    ).__run;
    return runner(modifier);
  },
  expect: {
    'meta-click': {
      params: { modifier: 'metaKey' },
      treatment: {
        modifier: 'metaKey',
        plainDefaultPrevented: true,
        plainNavigated: true,
        modDefaultPrevented: false,
        modIntercepted: false,
      },
      control: {
        modifier: 'metaKey',
        plainDefaultPrevented: true,
        plainNavigated: true,
        modDefaultPrevented: true,
        modIntercepted: true,
      },
    },
    'ctrl-click': {
      params: { modifier: 'ctrlKey' },
      treatment: {
        modifier: 'ctrlKey',
        plainDefaultPrevented: true,
        plainNavigated: true,
        modDefaultPrevented: false,
        modIntercepted: false,
      },
      control: {
        modifier: 'ctrlKey',
        plainDefaultPrevented: true,
        plainNavigated: true,
        modDefaultPrevented: true,
        modIntercepted: true,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
