import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'import-map-supports-check',
  title: 'HTMLScriptElement.supports recognizes importmap script type',
  question: 'Does HTMLScriptElement.supports() return true for importmap and false for an unrecognized script type?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: '#out { font-family: monospace; padding: 12px; }',
    js: `
let scriptType = 'unknown-type';
/*@variant*/
window.__importMapSupported = HTMLScriptElement.supports(scriptType);
`,
  },
  variants: {
    treatment: {
      label: 'Check HTMLScriptElement.supports("importmap")',
      js: `scriptType = 'importmap';`,
    },
    control: {
      label: 'Check HTMLScriptElement.supports("unknown-type")',
      js: `scriptType = 'not-a-script-type';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `scriptType = 'importmap';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    return {
      supported: (ctx.win as unknown as { __importMapSupported: boolean }).__importMapSupported,
    };
  },
  expect: {
    'importmap-script-type-supported': {
      treatment: { supported: true },
      control: { supported: false },
    },
  },
  viewport: { width: 640, height: 320 },
});
