import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'aria-reflection-and-inert-focus',
  title: 'ARIA IDL Property Reflection',
  question: 'Do reflected ariaBusy and ariaDisabled IDL assignments update element content attributes?',
  kind: 'fixture',
  fixture: {
    html: `<div id="aria-target">Status Target</div>`,
    css: `
#aria-target { margin-top: 12px; padding: 8px; }
`,
  },
  params: {
    markBusy: {
      kind: 'toggle',
      label: 'Set ariaBusy to "true"',
      default: true,
    },
  },
  variants: {
    treatment: {
      label: 'Reflected ARIA IDL enabled',
      js: `
const target = document.getElementById('aria-target');
const busyVal = window.__params?.markBusy ? 'true' : 'false';
target.ariaBusy = busyVal;
target.ariaDisabled = 'true';
`,
    },
    control: {
      label: 'Without ARIA IDL reflection',
      js: `
const target = document.getElementById('aria-target');
target.removeAttribute('aria-busy');
target.removeAttribute('aria-disabled');
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "target.ariaDisabled = 'true';",
  },
  observe: async (ctx) => {
    await ctx.settle();
    const target = ctx.doc.getElementById('aria-target');
    const ariaBusyAttr = target ? target.getAttribute('aria-busy') : null;
    const ariaDisabledAttr = target ? target.getAttribute('aria-disabled') : null;

    return {
      ariaBusyAttr,
      ariaDisabledAttr,
    };
  },
  expect: {
    'busy-true-reflected': {
      params: { markBusy: true },
      treatment: {
        ariaBusyAttr: 'true',
        ariaDisabledAttr: 'true',
      },
      control: {
        ariaBusyAttr: null,
        ariaDisabledAttr: null,
      },
    },
    'busy-false-reflected': {
      params: { markBusy: false },
      treatment: {
        ariaBusyAttr: 'false',
        ariaDisabledAttr: 'true',
      },
      control: {
        ariaBusyAttr: null,
        ariaDisabledAttr: null,
      },
    },
  },
  viewport: { width: 640, height: 360 },
});
