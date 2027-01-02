import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'http-request-cache-mode-option',
  title: 'Request.cache preserves explicit cache directives versus default mode',
  question:
    'Does constructing a Request with cache: "no-store" expose req.cache === "no-store" while omitting it yields "default"?',
  kind: 'fixture',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__run = () => {
  /*@variant*/
  return {
    cacheMode: req.cache,
    isDefault: req.cache === 'default',
    isNoStore: req.cache === 'no-store',
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Construct Request with cache: "no-store"',
      js: `const req = new Request('data:text/plain,ok', { cache: 'no-store' });`,
    },
    control: {
      label: 'Construct Request with default cache mode',
      js: `const req = new Request('data:text/plain,ok');`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `, { cache: 'no-store' }`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (
      ctx.win as unknown as {
        __run: () => { cacheMode: string; isDefault: boolean; isNoStore: boolean };
      }
    ).__run;
    return run();
  },
  expect: {
    'request-cache-mode': {
      treatment: {
        cacheMode: 'no-store',
        isDefault: false,
        isNoStore: true,
      },
      control: {
        cacheMode: 'default',
        isDefault: true,
        isNoStore: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
