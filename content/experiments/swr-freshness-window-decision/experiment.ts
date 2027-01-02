import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'swr-freshness-window-decision',
  title: 'Cache-Control s-maxage and stale-while-revalidate window evaluation',
  question: 'Does adding stale-while-revalidate allow a shared cache entry past s-maxage to serve stale content while revalidating instead of blocking on origin?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: '#out { font-family: monospace; padding: 12px; }',
    js: `
function classifyEdgeResponse(ageSeconds, cacheControlHeader) {
  const directives = new Map();
  for (const part of cacheControlHeader.split(',')) {
    const [rawKey, rawVal] = part.trim().split('=');
    directives.set(rawKey.trim().toLowerCase(), rawVal === undefined ? true : Number(rawVal.trim()));
  }
  const sMaxAge = Number(directives.get('s-maxage') ?? 0);
  const swr = Number(directives.get('stale-while-revalidate') ?? 0);
  if (ageSeconds < sMaxAge) return { status: 'HIT', revalidateBg: false };
  if (ageSeconds < sMaxAge + swr) return { status: 'STALE', revalidateBg: true };
  return { status: 'MISS', revalidateBg: false };
}
/*@variant*/
window.__edgeDecision = classifyEdgeResponse(120, header);
`,
  },
  variants: {
    treatment: {
      label: 's-maxage=60 with stale-while-revalidate=300',
      js: `const header = 'public, s-maxage=60, stale-while-revalidate=300';`,
    },
    control: {
      label: 's-maxage=60 without stale-while-revalidate',
      js: `const header = 'public, s-maxage=60';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `const header = 'public, s-maxage=60, stale-while-revalidate=300';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    return (ctx.win as unknown as { __edgeDecision: { status: string; revalidateBg: boolean } }).__edgeDecision;
  },
  expect: {
    'swr-serves-stale-within-window': {
      treatment: { status: 'STALE', revalidateBg: true },
      control: { status: 'MISS', revalidateBg: false },
    },
  },
  viewport: { width: 640, height: 320 },
});
