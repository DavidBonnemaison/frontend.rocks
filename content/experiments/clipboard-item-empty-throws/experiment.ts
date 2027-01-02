import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'clipboard-item-empty-throws',
  title: 'ClipboardItem rejects an empty items map with TypeError',
  question: 'Does constructing a ClipboardItem with an empty record throw a TypeError while a valid text/plain Blob succeeds and exposes its MIME type?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: '#out { font-family: monospace; padding: 12px; }',
    js: `
window.__runClipboardItem = () => {
  try {
    /*@variant*/
  } catch (err) {
    return {
      threw: true,
      errorName: err && err.name ? err.name : 'Error',
      types: [],
    };
  }
};
`,
  },
  variants: {
    treatment: {
      label: 'Empty ClipboardItem({})',
      js: `
let items = { 'text/plain': new Blob(['hello'], { type: 'text/plain' }) };
items = {};
const item = new ClipboardItem(items);
return { threw: false, errorName: null, types: Array.from(item.types) };`,
    },
    control: {
      label: 'Valid text/plain Blob ClipboardItem',
      js: `
const items = { 'text/plain': new Blob(['hello'], { type: 'text/plain' }) };
const item = new ClipboardItem(items);
return { threw: false, errorName: null, types: Array.from(item.types) };`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'items = {};',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as {
      __runClipboardItem: () => { threw: boolean; errorName: string | null; types: string[] };
    }).__runClipboardItem;
    return run();
  },
  expect: {
    'empty-items-throws-typeerror': {
      treatment: {
        threw: true,
        errorName: 'TypeError',
        types: [],
      },
      control: {
        threw: false,
        errorName: null,
        types: ['text/plain'],
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
