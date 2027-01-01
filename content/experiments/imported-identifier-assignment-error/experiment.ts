import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'imported-identifier-assignment-error',
  title: 'Imported bindings are immutable (read-only)',
  question: 'Does attempting to reassign an imported identifier throw a TypeError or SyntaxError at runtime?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status">ready</div>',
    css: '#status { font-family: monospace; padding: 12px; }',
    js: `
const blobA = new Blob(["export let counter = 1;"], { type: 'text/javascript' });
const urlA = URL.createObjectURL(blobA);

window.__testImport = async () => {
  /*@variant*/
};
`,
  },
  variants: {
    treatment: {
      label: 'Direct assignment to imported binding',
      js: `
  const code = [
    'import { counter } from "' + urlA + '";',
    'counter = 2;',
  ].join('\\n');
  const blobB = new Blob([code], { type: 'text/javascript' });
  const urlB = URL.createObjectURL(blobB);
  try {
    await import(urlB);
    return { threw: false, errorType: null };
  } catch (err) {
    return { threw: true, errorType: err && err.name ? err.name : String(err) };
  }
`,
    },
    control: {
      label: 'Read-only access without assignment',
      js: `
  const code = [
    'import { counter } from "' + urlA + '";',
    'const readVal = counter + 1;',
  ].join('\\n');
  const blobB = new Blob([code], { type: 'text/javascript' });
  const urlB = URL.createObjectURL(blobB);
  try {
    await import(urlB);
    return { threw: false, errorType: null };
  } catch (err) {
    return { threw: true, errorType: err && err.name ? err.name : String(err) };
  }
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "counter = 2;",
  },
  observe: async (ctx) => {
    await ctx.settle();
    const testFn = (ctx.win as unknown as { __testImport: () => Promise<{ threw: boolean; errorType: string | null }> }).__testImport;
    const res = await testFn();
    return res;
  },
  expect: {
    'import-binding-reassign': {
      treatment: { threw: true, errorType: 'TypeError' },
      control: { threw: false, errorType: null },
    },
  },
  viewport: { width: 640, height: 360 },
});
