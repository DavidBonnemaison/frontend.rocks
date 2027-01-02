import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'typedarray-shared-buffer-aliasing',
  title: 'TypedArray subarray shares ArrayBuffer while slice copies memory',
  question:
    'Does mutating a Uint8Array subarray mutate the original buffer view, while slice creates an independent copy?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__run = () => {
  const original = new Uint8Array([10, 20, 30, 40]);
  /*@variant*/
  derived[0] = 99;
  return {
    originalFirst: original[0],
    derivedFirst: derived[0],
    sharesBuffer: original.buffer === derived.buffer,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Create zero-copy view with original.subarray(0, 2)',
      js: `const derived = false && true ? original.slice(0, 2) : original.subarray(0, 2);`,
    },
    control: {
      label: 'Copy bytes into new buffer with original.slice(0, 2)',
      js: `const derived = original.slice(0, 2);`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'false && ',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (
      ctx.win as unknown as {
        __run: () => { originalFirst: number; derivedFirst: number; sharesBuffer: boolean };
      }
    ).__run;
    return run();
  },
  expect: {
    'subarray-aliases-buffer': {
      treatment: {
        originalFirst: 99,
        derivedFirst: 99,
        sharesBuffer: true,
      },
      control: {
        originalFirst: 10,
        derivedFirst: 99,
        sharesBuffer: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
