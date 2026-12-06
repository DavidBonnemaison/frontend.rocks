import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'v8-property-order-own-keys-shape',
  title: 'Property creation order and delete determine Object.keys order',
  question:
    'Does Object.keys preserve insertion order for non-integer string keys, and does deleting and re-adding a property move it to the end while assigning undefined keeps its position?',
  kind: 'fixture',
  fixture: {
    html: '<pre id="out"></pre>',
    js: `
window.__inspectKeys = (mode) => {
  const obj = {};
  if (mode === 'a-first') {
    obj.a = 1;
    obj.b = 2;
  } else {
    obj.b = 2;
    obj.a = 1;
  }
  const initial = Object.keys(obj);
  /*@variant*/
  const after = Object.keys(obj);
  const out = document.getElementById('out');
  if (out) out.textContent = JSON.stringify({ initial, after });
  return { initial, after };
};`,
  },
  params: {
    mode: {
      kind: 'select',
      label: 'Initial creation order',
      options: ['a-first', 'b-first'],
      default: 'a-first',
    },
  },
  variants: {
    treatment: {
      label: 'Delete property a and re-add it',
      js: `
delete obj.a;
obj.a = 1;`,
    },
    control: {
      label: 'Assign undefined to property a instead of deleting',
      js: `
obj.a = undefined;
obj.a = 1;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'delete obj.a;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const mode = typeof ctx.params.mode === 'string' ? ctx.params.mode : 'a-first';
    const inspect = (
      ctx.win as unknown as {
        __inspectKeys: (m: string) => { initial: string[]; after: string[] };
      }
    ).__inspectKeys;
    return inspect(mode);
  },
  expect: {
    'a-first-delete-reorders': {
      params: { mode: 'a-first' },
      treatment: { initial: ['a', 'b'], after: ['b', 'a'] },
      control: { initial: ['a', 'b'], after: ['a', 'b'] },
    },
    'b-first-preserves-b-order': {
      params: { mode: 'b-first' },
      treatment: { initial: ['b', 'a'], after: ['b', 'a'] },
      control: { initial: ['b', 'a'], after: ['b', 'a'] },
    },
  },
  viewport: { width: 800, height: 600 },
});
