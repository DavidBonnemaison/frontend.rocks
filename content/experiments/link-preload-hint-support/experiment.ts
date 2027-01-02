import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'link-preload-hint-support',
  title: 'DOMTokenList.supports recognizes preload link hints',
  question: 'Does link.relList.supports() report true for preload hints and false for unknown link relation tokens?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: '#out { font-family: monospace; padding: 12px; }',
    js: `
const link = document.createElement('link');
let relToken = 'unknown-hint';
/*@variant*/
window.__preloadSupported = link.relList.supports(relToken);
`,
  },
  variants: {
    treatment: {
      label: 'Check rel="preload" support',
      js: `relToken = 'preload';`,
    },
    control: {
      label: 'Check unknown rel token support',
      js: `relToken = 'nonexistent-hint';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `relToken = 'preload';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const supported = (ctx.win as unknown as { __preloadSupported: boolean }).__preloadSupported;
    return { supported };
  },
  expect: {
    'preload-rel-supported': {
      treatment: { supported: true },
      control: { supported: false },
    },
  },
  viewport: { width: 640, height: 320 },
});
