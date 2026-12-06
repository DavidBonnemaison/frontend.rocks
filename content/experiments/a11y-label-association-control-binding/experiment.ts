import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'a11y-label-association-control-binding',
  title: '<label for> binds control and forwards clicks; <div> does not',
  question:
    'Does <label for="email"> bind label.control, populate input.labels, and forward click activation to the input, whereas a <div> leaves them unbound?',
  kind: 'fixture',
  fixture: {
    html: '<div id="row"><!--@variant--><input id="email" type="email" /></div>',
    css: 'body { margin: 16px; } #lbl { display: inline-block; margin-right: 8px; cursor: pointer; }',
  },
  params: {
    useLabelFor: {
      kind: 'toggle',
      label: 'Keep for="email" binding on label',
      default: true,
    },
  },
  variants: {
    treatment: {
      label: 'Native <label for="email"> element',
      html: '<label id="lbl" for="email">Work email</label>',
    },
    control: {
      label: 'Plain <div class="label"> element',
      html: '<div id="lbl" class="label">Work email</div>',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'for="email"',
  },
  observe: (ctx) => {
    const lbl = ctx.doc.getElementById('lbl') as HTMLElement | null;
    const input = ctx.doc.getElementById('email') as HTMLInputElement | null;
    if (!lbl || !input) throw new Error('missing label or input element');
    if (ctx.params.useLabelFor === false) {
      lbl.removeAttribute('for');
    }
    const controlAttr = 'control' in lbl ? (lbl as HTMLLabelElement).control : null;
    const labelsCount = input.labels ? input.labels.length : 0;
    let inputClicked = false;
    input.addEventListener('click', () => {
      inputClicked = true;
    }, { once: true });
    lbl.click();
    return {
      tagName: lbl.tagName,
      hasControl: controlAttr === input,
      inputLabelsCount: labelsCount,
      forwardedClick: inputClicked,
    };
  },
  expect: {
    'explicit-for-binding': {
      params: { useLabelFor: true },
      treatment: {
        tagName: 'LABEL',
        hasControl: true,
        inputLabelsCount: 1,
        forwardedClick: true,
      },
      control: {
        tagName: 'DIV',
        hasControl: false,
        inputLabelsCount: 0,
        forwardedClick: false,
      },
    },
    'missing-for-attribute': {
      params: { useLabelFor: false },
      treatment: {
        tagName: 'LABEL',
        hasControl: false,
        inputLabelsCount: 0,
        forwardedClick: false,
      },
      control: {
        tagName: 'DIV',
        hasControl: false,
        inputLabelsCount: 0,
        forwardedClick: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
