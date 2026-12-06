import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-var-iacvt-discards-prior-declaration',
  title: 'IACVT var() discards prior declaration and resets to inherited or initial',
  question:
    'When var(--bad) substitutes 16px into color and background-color, do they reset to inherited or initial values instead of the prior declaration?',
  kind: 'fixture',
  fixture: {
    html: `<div class="parent">
  <div id="target">IACVT target</div>
</div>`,
    css: `
.parent { color: rgb(0, 0, 255); background-color: rgb(255, 255, 0); }
#target { padding: 12px; }`,
  },
  params: {
    validColor: {
      kind: 'select',
      label: 'Prior Valid Color',
      options: ['red', 'green'],
      default: 'red',
    },
  },
  variants: {
    treatment: {
      label: 'var(--bad) resolves to 16px, triggering IACVT',
      css: `:root { --bad: 16px; }
#target {
  color: var(--validColor);
  color: var(--bad);
  background-color: var(--validColor);
  background-color: var(--bad);
}`,
    },
    control: {
      label: 'Static 16px fails at parse time, preserving prior declaration',
      css: `#target {
  color: var(--validColor);
  color: 16px;
  background-color: var(--validColor);
  background-color: 16px;
}`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '\n  color: var(--bad);',
  },
  observe: (ctx) => {
    const target = ctx.doc.getElementById('target');
    if (!target) throw new Error('missing #target');
    const style = ctx.win.getComputedStyle(target);
    const validColor = typeof ctx.params.validColor === 'string' ? ctx.params.validColor : 'red';
    const expectedPrior = validColor === 'green' ? 'rgb(0, 128, 0)' : 'rgb(255, 0, 0)';
    return {
      color: style.color,
      backgroundColor: style.backgroundColor,
      discardedPriorColor: style.color !== expectedPrior,
    };
  },
  expect: {
    'iacvt-prior-red': {
      params: { validColor: 'red' },
      treatment: {
        color: 'rgb(0, 0, 255)',
        backgroundColor: 'rgba(0, 0, 0, 0)',
        discardedPriorColor: true,
      },
      control: {
        color: 'rgb(255, 0, 0)',
        backgroundColor: 'rgb(255, 0, 0)',
        discardedPriorColor: false,
      },
    },
    'iacvt-prior-green': {
      params: { validColor: 'green' },
      treatment: {
        color: 'rgb(0, 0, 255)',
        backgroundColor: 'rgba(0, 0, 0, 0)',
        discardedPriorColor: true,
      },
      control: {
        color: 'rgb(0, 128, 0)',
        backgroundColor: 'rgb(0, 128, 0)',
        discardedPriorColor: false,
      },
    },
  },
  viewport: { width: 800, height: 240 },
});
