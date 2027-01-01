import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'top-layer-activation-order',
  title: 'Top layer elements stack by activation order, not DOM tree order',
  question: 'Does the dialog opened later appear in front of an earlier-opened dialog, regardless of DOM tree hierarchy?',
  kind: 'fixture',
  fixture: {
    html: `<div id="branch-a" style="z-index: 1000;">\n  <dialog id="dialog-a" class="box">Dialog A</dialog>\n</div>\n<div id="branch-b" style="z-index: 1;">\n  <dialog id="dialog-b" class="box">Dialog B</dialog>\n</div>`,
    css: `\nbody { margin: 0; padding: 0; }\n.box {\n  position: fixed;\n  top: 50px;\n  left: 50px;\n  width: 200px;\n  height: 200px;\n  margin: 0;\n  padding: 0;\n  border: none;\n}\n#dialog-a { background: rgba(255, 0, 0, 0.8); }\n#dialog-b { background: rgba(0, 0, 255, 0.8); }\n`,
  },
  variants: {
    treatment: {
      label: 'Dialog A opened first, then Dialog B opened second',
      js: `\nconst da = document.getElementById('dialog-a');\nconst db = document.getElementById('dialog-b');\nda.showModal();\ndb.showModal();\n`,
    },
    control: {
      label: 'Dialog B opened first, then Dialog A opened second',
      js: `\nconst da = document.getElementById('dialog-a');\nconst db = document.getElementById('dialog-b');\ndb.showModal();\nda.showModal();\n`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'db.showModal();',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const hit = ctx.doc.elementFromPoint(100, 100);
    return {
      topElementId: hit ? hit.id : null,
    };
  },
  expect: {
    'stacking-reflects-show-modal-order': {
      treatment: {
        topElementId: 'dialog-b',
      },
      control: {
        topElementId: 'dialog-a',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
