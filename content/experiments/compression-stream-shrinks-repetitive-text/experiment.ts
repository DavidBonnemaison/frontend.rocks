import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'compression-stream-shrinks-repetitive-text',
  title: 'CompressionStream reduces repetitive payload byte size',
  question: 'Does streaming repetitive text through CompressionStream(deflate) produce fewer bytes than encoding the raw UTF-8 stream?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: '#out { font-family: monospace; padding: 12px; }',
    js: `
window.__measurePayload = async () => {
  const text = 'function renderCard(id){return "<div class=card>"+id+"</div>";}'.repeat(40);
  const rawBytes = new TextEncoder().encode(text);
  /*@variant*/
};
`,
  },
  variants: {
    treatment: {
      label: 'Compressed via CompressionStream("deflate")',
      js: `
const cs = new CompressionStream('deflate');
const stream = new Blob([rawBytes]).stream().pipeThrough(cs);
const buf = await new Response(stream).arrayBuffer();
return { compressedSmaller: buf.byteLength < rawBytes.byteLength / 4 };`,
    },
    control: {
      label: 'Uncompressed raw UTF-8 payload',
      js: `
const buf = rawBytes.buffer;
return { compressedSmaller: buf.byteLength < rawBytes.byteLength / 4 };`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'const stream = new Blob([rawBytes]).stream().pipeThrough(cs);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const fn = (ctx.win as unknown as { __measurePayload: () => Promise<{ compressedSmaller: boolean }> }).__measurePayload;
    return fn();
  },
  expect: {
    'repetitive-text-compresses-below-quarter': {
      treatment: { compressedSmaller: true },
      control: { compressedSmaller: false },
    },
  },
  viewport: { width: 640, height: 320 },
});
