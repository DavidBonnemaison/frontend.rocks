import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'native-dialog-close-returnvalue',
  title: 'dialog.close(value) updates returnValue, removes open, and fires close event',
  question:
    'Does dialog.close(value) remove the open attribute, set dialog.returnValue, and fire the close event, whereas removing open directly leaves returnValue empty and skips the close event?',
  kind: 'fixture',
  fixture: {
    html: `<dialog id="dlg">Confirm action</dialog>`,
    css: `body { margin: 0; font-family: sans-serif; }`,
    js: `
window.__closeFired = false;
const dlg = document.getElementById('dlg');
if (dlg) {
  dlg.addEventListener('close', () => {
    window.__closeFired = true;
  });
}
`,
  },
  params: {
    result: {
      kind: 'select',
      label: 'Close return value',
      options: ['confirmed', 'cancelled'],
      default: 'confirmed',
    },
  },
  variants: {
    treatment: {
      label: 'Closed via dialog.close(result)',
      js: `
window.__runClose = (val) => {
  const d = document.getElementById('dlg');
  if (!d) return;
  d.showModal();
  d.close(val);
};
`,
    },
    control: {
      label: 'Hidden by removing open attribute directly',
      js: `
window.__runClose = () => {
  const d = document.getElementById('dlg');
  if (!d) return;
  d.showModal();
  d.removeAttribute('open');
};
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'd.close(val);',
  },
  observe: async (ctx) => {
    const d = ctx.doc.getElementById('dlg') as HTMLDialogElement | null;
    const win = ctx.win as unknown as {
      __closeFired?: boolean;
      __runClose?: (v: string) => void;
    };
    if (!d || typeof win.__runClose !== 'function') {
      throw new Error('missing dialog fixture');
    }
    const val = typeof ctx.params.result === 'string' ? ctx.params.result : 'confirmed';
    win.__runClose(val);
    await ctx.settle();
    await new Promise<void>((resolve) => ctx.win.setTimeout(resolve, 100));
    return {
      hasOpenAttribute: d.hasAttribute('open'),
      openProperty: d.open,
      returnValue: d.returnValue,
      closeEventFired: Boolean(win.__closeFired),
    };
  },
  expect: {
    'close-confirmed': {
      params: { result: 'confirmed' },
      treatment: {
        hasOpenAttribute: false,
        openProperty: false,
        returnValue: 'confirmed',
        closeEventFired: true,
      },
      control: {
        hasOpenAttribute: false,
        openProperty: false,
        returnValue: '',
        closeEventFired: false,
      },
    },
    'close-cancelled': {
      params: { result: 'cancelled' },
      treatment: {
        hasOpenAttribute: false,
        openProperty: false,
        returnValue: 'cancelled',
        closeEventFired: true,
      },
      control: {
        hasOpenAttribute: false,
        openProperty: false,
        returnValue: '',
        closeEventFired: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
