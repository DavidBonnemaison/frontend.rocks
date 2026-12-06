import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'native-dialog-showmodal-escapes-stacking-context',
  title: 'dialog.showModal() escapes parent stacking context and overflow clipping',
  question:
    'Does dialog.showModal() paint above an external z-index header and escape a z-index: 1, overflow: hidden parent, whereas dialog.show() stays trapped and clipped?',
  kind: 'fixture',
  fixture: {
    html: `<header id="header" class="header">Header</header>
<section id="parent" class="parent"><dialog id="dlg" class="dlg">Modal</dialog></section>`,
    css: `
body { margin: 0; font-family: sans-serif; }
.header { position: fixed; top: 0; left: 0; width: 160px; height: 80px; z-index: var(--headerZ); background: #c7d2fe; }
.parent { position: relative; z-index: 1; overflow: hidden; width: 120px; height: 40px; }
.dlg { position: absolute; inset: 10px auto auto 10px; margin: 0; width: 220px; height: 60px; padding: 0; border: 0; background: #86efac; z-index: 9999; }`,
  },
  params: {
    headerZ: {
      kind: 'range',
      label: 'External header z-index',
      min: 100,
      max: 9999,
      step: 1,
      default: 9999,
    },
  },
  variants: {
    treatment: {
      label: 'Opened with dialog.showModal() in the top layer',
      js: 'const dlg = document.getElementById("dlg"); if (dlg) dlg.showModal();',
    },
    control: {
      label: 'Opened non-modally with dialog.show() inside parent',
      js: 'const dlg = document.getElementById("dlg"); if (dlg) dlg.show();',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'dlg.showModal();',
  },
  observe: (ctx) => {
    const dlg = ctx.doc.getElementById('dlg') as HTMLDialogElement | null;
    if (!dlg) throw new Error('missing #dlg');
    const hitHeader = ctx.doc.elementFromPoint(100, 30);
    const hitOutside = ctx.doc.elementFromPoint(200, 30);
    return {
      isOpen: dlg.open,
      isModal: dlg.matches(':modal'),
      hitOverHeader: hitHeader ? hitHeader.id : null,
      dialogVisibleOutsideParentClip: hitOutside ? hitOutside.id === 'dlg' : false,
    };
  },
  expect: {
    'escapes-z-9999': {
      params: { headerZ: 9999 },
      treatment: {
        isOpen: true,
        isModal: true,
        hitOverHeader: 'dlg',
        dialogVisibleOutsideParentClip: true,
      },
      control: {
        isOpen: true,
        isModal: false,
        hitOverHeader: 'header',
        dialogVisibleOutsideParentClip: false,
      },
    },
    'escapes-z-100': {
      params: { headerZ: 100 },
      treatment: {
        isOpen: true,
        isModal: true,
        hitOverHeader: 'dlg',
        dialogVisibleOutsideParentClip: true,
      },
      control: {
        isOpen: true,
        isModal: false,
        hitOverHeader: 'header',
        dialogVisibleOutsideParentClip: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
