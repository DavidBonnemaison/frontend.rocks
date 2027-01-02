import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-scope-lower-scoping-limit',
  title: 'CSS @scope lower limit boundary stops selector matching',
  question: 'Do elements inside a lower scoping limit boundary ignore rules scoped to the upper root?',
  kind: 'fixture',
  fixture: {
    html: `<div class="card">
  <p id="inside-root">Inside root</p>
  <div class="nested">
    <p id="inside-limit">Inside limit</p>
  </div>
</div>`,
    css: `
      p { color: rgb(255, 0, 0); }
    `,
  },
  variants: {
    treatment: {
      label: '@scope (.card) to (.nested) applies scoping limit',
      css: `@scope (.card) to (.nested) {
  p { color: rgb(0, 128, 0); }
}`,
    },
    control: {
      label: '@scope (.card) without lower limit',
      css: `@scope (.card) {
  p { color: rgb(0, 128, 0); }
}`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'to (.nested)',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const pInsideRoot = ctx.doc.getElementById('inside-root');
    const pInsideLimit = ctx.doc.getElementById('inside-limit');
    if (!pInsideRoot || !pInsideLimit) {
      throw new Error('Required paragraphs not found');
    }
    return {
      insideRootColor: ctx.win.getComputedStyle(pInsideRoot).color,
      insideLimitColor: ctx.win.getComputedStyle(pInsideLimit).color,
    };
  },
  expect: {
    'lower-limit-excludes-nested-descendants': {
      treatment: {
        insideRootColor: 'rgb(0, 128, 0)',
        insideLimitColor: 'rgb(255, 0, 0)',
      },
      control: {
        insideRootColor: 'rgb(0, 128, 0)',
        insideLimitColor: 'rgb(0, 128, 0)',
      },
    },
  },
  viewport: { width: 640, height: 400 },
});
