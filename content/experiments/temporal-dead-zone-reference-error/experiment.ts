import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'temporal-dead-zone-reference-error',
  title: 'Temporal Dead Zone Throws ReferenceError',
  question: 'Does accessing a lexical let binding before its declaration evaluates throw a ReferenceError?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
      function testScope() {
        let errorType = 'None';
        /*@variant*/
        return errorType;
      }
      window.__result = testScope();
    `,
  },
  variants: {
    treatment: {
      label: 'Read before let declaration (TDZ access)',
      js: `
        try {
          const x = val;
        } catch (err) {
          if (err instanceof ReferenceError) {
            errorType = 'ReferenceError';
          } else {
            errorType = 'OtherError';
          }
        }
        let val = 42;
      `,
    },
    control: {
      label: 'Read after let declaration (normal access)',
      js: `
        let val = 42;
        try {
          const x = val;
        } catch (err) {
          if (err instanceof ReferenceError) {
            errorType = 'ReferenceError';
          } else {
            errorType = 'OtherError';
          }
        }
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'const x = val;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const result = (ctx.win as unknown as { __result: string }).__result;
    return {
      thrownError: result,
    };
  },
  expect: {
    'tdz-throws-reference-error': {
      treatment: { thrownError: 'ReferenceError' },
      control: { thrownError: 'None' },
    },
  },
});
