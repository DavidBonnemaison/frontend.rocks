import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-var-inherits-and-substitutes-at-computed-time',
  title: 'Overriding --gap on a descendant updates inherited var() consumers',
  question:
    'Does overriding --gap on a nested container update padding: var(--gap) on its descendant without redeclaring padding?',
  kind: 'fixture',
  fixture: {
    html: `<div id="root-card" class="card">
  <div id="outer-child" class="slot">Outer</div>
  <div id="scoped-branch" class="branch">
    <div id="inner-child" class="slot">Inner</div>
  </div>
</div>`,
    css: `
:root { --gap: 8px; }
.slot { padding: var(--gap); }`,
  },
  params: {
    subtreeGap: {
      kind: 'range',
      label: 'Subtree --gap',
      min: 16,
      max: 48,
      step: 8,
      default: 32,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Descendant branch overrides --gap without redeclaring padding',
      css: `#scoped-branch { --gap: var(--subtreeGap); }`,
    },
    control: {
      label: 'No subtree override; both slots inherit :root --gap',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '--gap: var(--subtreeGap);',
  },
  observe: (ctx) => {
    const outer = ctx.doc.getElementById('outer-child');
    const inner = ctx.doc.getElementById('inner-child');
    if (!outer || !inner) throw new Error('missing slot elements');
    const outerPadding = Math.round(parseFloat(ctx.win.getComputedStyle(outer).paddingTop));
    const innerPadding = Math.round(parseFloat(ctx.win.getComputedStyle(inner).paddingTop));
    const expected = typeof ctx.params.subtreeGap === 'number' ? ctx.params.subtreeGap : 32;
    return {
      outerPadding,
      innerPadding,
      subtreeOverridden: outerPadding === 8 && innerPadding === expected,
    };
  },
  expect: {
    'subtree-gap-32': {
      params: { subtreeGap: 32 },
      treatment: {
        outerPadding: 8,
        innerPadding: 32,
        subtreeOverridden: true,
      },
      control: {
        outerPadding: 8,
        innerPadding: 8,
        subtreeOverridden: false,
      },
    },
    'subtree-gap-48': {
      params: { subtreeGap: 48 },
      treatment: {
        outerPadding: 8,
        innerPadding: 48,
        subtreeOverridden: true,
      },
      control: {
        outerPadding: 8,
        innerPadding: 8,
        subtreeOverridden: false,
      },
    },
  },
  viewport: { width: 800, height: 240 },
});
