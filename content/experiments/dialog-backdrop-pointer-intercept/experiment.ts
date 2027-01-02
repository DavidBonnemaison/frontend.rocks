import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'dialog-backdrop-pointer-intercept',
  title: 'Top-layer modal backdrop intercepts pointer events across the viewport',
  question: 'Does opening a dialog via showModal intercept pointer events hitting elements behind it outside the dialog box?',
  kind: 'fixture',
  fixture: {
    html: `
<button id="bg-btn">Background Button</button>
<dialog id="modal-dlg">
  <p>Inside dialog</p>
</dialog>`,
    css: `
body { margin: 0; padding: 0; }
#bg-btn {
  position: fixed;
  top: 80px;
  left: 80px;
  width: 140px;
  height: 50px;
  z-index: 1;
}
#modal-dlg {
  position: fixed;
  top: 300px;
  left: 300px;
  width: 200px;
  height: 100px;
  margin: 0;
  padding: 10px;
}`,
    js: `
const dlg = document.getElementById('modal-dlg');
/*@variant*/
`,
  },
  variants: {
    treatment: {
      label: 'Dialog shown with showModal() (modal in top layer)',
      js: `dlg.showModal();`,
    },
    control: {
      label: 'Dialog not shown',
      js: `/* dialog stays closed */`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'dlg.showModal();',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const hit = ctx.doc.elementFromPoint(100, 100);
    const hitId = hit ? hit.id || hit.tagName.toLowerCase() : null;
    return {
      hitTarget: hitId,
    };
  },
  expect: {
    'backdrop-blocks-background-click': {
      treatment: { hitTarget: 'modal-dlg' },
      control: { hitTarget: 'bg-btn' },
    },
  },
  viewport: { width: 800, height: 600 },
});
