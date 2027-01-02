import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'at-property-inherits-false',
  title: '@property inherits: false blocks custom property cascade',
  question: 'Does inherits: false prevent a parent custom property value from cascading to an undeclared child?',
  kind: 'fixture',
  fixture: {
    html: `<div class="parent"><div class="child">Child Element</div></div>`,
    css: `
.parent {
  --custom-length: 50px;
}
.child {
  /* no local declaration for --custom-length */
}
`,
  },
  variants: {
    treatment: {
      label: 'inherits: false registered via @property',
      css: `
@property --custom-length {
  syntax: '<length>';
  inherits: false;
  initial-value: 10px;
}
`,
    },
    control: {
      label: 'Standard CSS custom property without @property (inherits by default)',
      css: `
/* standard custom property behaves with inherits: true */
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'inherits: false;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const child = ctx.doc.querySelector('.child');
    if (!child) throw new Error('missing .child');
    const style = ctx.win.getComputedStyle(child);
    const val = style.getPropertyValue('--custom-length').trim();
    return {
      childValue: val,
    };
  },
  expect: {
    'property-cascade-blocked': {
      treatment: {
        childValue: '10px',
      },
      control: {
        childValue: '50px',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
