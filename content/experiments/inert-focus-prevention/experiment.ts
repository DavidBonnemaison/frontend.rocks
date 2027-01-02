import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'inert-focus-prevention',
  title: 'Inert Subtree Focus Prevention',
  question: 'Does calling focus() on a button inside an inert container fail to transfer document.activeElement?',
  kind: 'fixture',
  fixture: {
    html: `
      <div id="standard-container">
        <button id="btn-standard" type="button">Standard Button</button>
      </div>
      <div id="target-container">
        <button id="btn-target" type="button">Target Button</button>
      </div>
    `,
    css: `button { padding: 8px 16px; font-size: 14px; }`,
    js: `
      const targetContainer = document.getElementById('target-container');
      /*@variant*/
    `,
  },
  variants: {
    treatment: {
      label: 'With inert attribute',
      js: `targetContainer.inert = true;`,
    },
    control: {
      label: 'Without inert attribute',
      js: `targetContainer.inert = false;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `targetContainer.inert = true;`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const btnStandard = ctx.doc.getElementById('btn-standard');
    const btnTarget = ctx.doc.getElementById('btn-target');
    if (!btnStandard || !btnTarget) throw new Error('Missing test buttons');
    btnStandard.focus();
    const activeBefore = ctx.doc.activeElement ? ctx.doc.activeElement.id : null;
    btnTarget.focus();
    const activeAfter = ctx.doc.activeElement ? ctx.doc.activeElement.id : null;
    return {
      activeBefore,
      activeAfter,
      focusedTarget: activeAfter === 'btn-target',
    };
  },
  expect: {
    'focus-prevented-by-inert': {
      treatment: {
        activeBefore: 'btn-standard',
        activeAfter: 'btn-standard',
        focusedTarget: false,
      },
      control: {
        activeBefore: 'btn-standard',
        activeAfter: 'btn-target',
        focusedTarget: true,
      },
    },
  },
  viewport: { width: 640, height: 400 },
});
