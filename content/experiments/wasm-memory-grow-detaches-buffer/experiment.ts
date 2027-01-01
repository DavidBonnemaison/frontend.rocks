import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'wasm-memory-grow-detaches-buffer',
  title: 'WebAssembly.Memory.grow detaches previous ArrayBuffer views',
  question:
    'Does calling mem.grow(1) detach the previously returned mem.buffer (byteLength 0) while exposing a larger buffer?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__run = () => {
  const mem = new WebAssembly.Memory({ initial: 1, maximum: 4 });
  const before = mem.buffer;
  /*@variant*/
  return {
    oldByteLength: before.byteLength,
    newByteLength: mem.buffer.byteLength,
    sameReference: before === mem.buffer,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Call mem.grow(1) to expand linear memory by 1 page (64 KiB)',
      js: `mem.grow(1);`,
    },
    control: {
      label: 'Leave linear memory at initial 1 page (64 KiB)',
      js: `/* no grow */`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'mem.grow(1);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (
      ctx.win as unknown as {
        __run: () => { oldByteLength: number; newByteLength: number; sameReference: boolean };
      }
    ).__run;
    return run();
  },
  expect: {
    'grow-detaches-old-buffer': {
      treatment: {
        oldByteLength: 0,
        newByteLength: 131072,
        sameReference: false,
      },
      control: {
        oldByteLength: 65536,
        newByteLength: 65536,
        sameReference: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
