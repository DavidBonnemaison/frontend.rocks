import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'cache-status-structured-headers',
  title: 'Vary Header Cache Key Matching',
  question: 'Does nominating a header in Vary cause a cache lookup to miss when that request header value differs from the stored request?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out">pending</div>',
    js: `
      function matchVary(storedHeaders, incomingHeaders, varyHeader) {
        if (!varyHeader) return true;
        const fields = varyHeader.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
        if (fields.includes('*')) return false;
        return fields.every((name) => {
          const a = storedHeaders.get(name);
          const b = incomingHeaders.get(name);
          return a === b;
        });
      }
      window.__runVaryCheck = () => {
        const stored = new Headers({ 'Accept-Encoding': 'br' });
        const incoming = new Headers({ 'Accept-Encoding': 'gzip' });
        let vary = '';
        /*@variant*/
        return matchVary(stored, incoming, vary);
      };
    `,
  },
  variants: {
    treatment: {
      label: 'With Vary: Accept-Encoding',
      js: `vary = 'Accept-Encoding';`,
    },
    control: {
      label: 'Without Vary header',
      js: `vary = '';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `vary = 'Accept-Encoding';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __runVaryCheck: () => boolean }).__runVaryCheck;
    return { cacheHit: run() };
  },
  expect: {
    'cache-key-vary-mismatch': {
      treatment: { cacheHit: false },
      control: { cacheHit: true },
    },
  },
  viewport: { width: 640, height: 320 },
});
