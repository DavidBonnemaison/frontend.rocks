import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'popover-beforetoggle-cancelable',
  title: 'preventDefault() on beforetoggle cancels opening a popover',
  question:
    'Does calling event.preventDefault() on the beforetoggle event prevent showPopover() from opening the popover and suppress the toggle event?',
  kind: 'fixture',
  fixture: {
    html: `<div id="panel" popover="auto">Panel</div>`,
    css: `
body { margin: 0; font-family: sans-serif; }
#panel { position: fixed; inset: 16px auto auto 16px; margin: 0; padding: 8px 12px; background: #bbf7d0; border: 1px solid #15803d; }`,
    js: `
/*@variant*/
window.__log = {
  beforetoggleFired: false,
  beforetoggleCancelable: false,
  beforetoggleDefaultPrevented: false,
  toggleFired: false,
};
const panel = document.getElementById('panel');
if (panel) {
  panel.addEventListener('beforetoggle', (e) => {
    window.__log.beforetoggleFired = true;
    window.__log.beforetoggleCancelable = e.cancelable;
    window.__log.beforetoggleDefaultPrevented = e.defaultPrevented;
  });
  panel.addEventListener('toggle', () => {
    window.__log.toggleFired = true;
  });
}`,
  },
  variants: {
    treatment: {
      label: 'Cancel beforetoggle with preventDefault()',
      js: `const p = document.getElementById('panel'); if (p) { p.addEventListener('beforetoggle', (e) => { e.preventDefault(); }); }`,
    },
    control: {
      label: 'Allow beforetoggle to proceed',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'e.preventDefault();',
  },
  observe: async (ctx) => {
    const panel = ctx.doc.getElementById('panel') as HTMLElement | null;
    if (!panel) throw new Error('missing panel element');
    panel.showPopover();
    await ctx.settle();
    const log = (
      ctx.win as unknown as {
        __log: {
          beforetoggleFired: boolean;
          beforetoggleCancelable: boolean;
          beforetoggleDefaultPrevented: boolean;
          toggleFired: boolean;
        };
      }
    ).__log;
    return {
      beforetoggleFired: log.beforetoggleFired,
      beforetoggleCancelable: log.beforetoggleCancelable,
      beforetoggleDefaultPrevented: log.beforetoggleDefaultPrevented,
      toggleFired: log.toggleFired,
      isOpen: panel.matches(':popover-open'),
    };
  },
  expect: {
    'beforetoggle-cancels-open': {
      treatment: {
        beforetoggleFired: true,
        beforetoggleCancelable: true,
        beforetoggleDefaultPrevented: true,
        toggleFired: false,
        isOpen: false,
      },
      control: {
        beforetoggleFired: true,
        beforetoggleCancelable: true,
        beforetoggleDefaultPrevented: false,
        toggleFired: true,
        isOpen: true,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
