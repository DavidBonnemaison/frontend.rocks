import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'state-topology-structuredclone-isolation',
  title: 'structuredClone isolates nested object mutations across boundaries',
  question:
    'Does structuredClone isolate nested array mutations from the source state, whereas direct reference assignment mutates the source object?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: 'body { margin: 0; font-family: monospace; }',
    js: `
window.__runIsolation = (nestedCount) => {
  const source = {
    filters: Array.from({ length: nestedCount }, (_, i) => ({ id: i + 1, active: false })),
  };
  const target = window.__useStructuredClone ? structuredClone(source) : source;
  target.filters[0].active = true;
  target.filters.push({ id: nestedCount + 1, active: true });
  return {
    sourceFirstActive: source.filters[0].active,
    sourceLength: source.filters.length,
    targetFirstActive: target.filters[0].active,
    targetLength: target.filters.length,
    sameReference: target === source,
  };
};
`,
  },
  params: {
    nestedCount: {
      kind: 'range',
      label: 'Nested filter items',
      min: 1,
      max: 5,
      step: 1,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Clone state via structuredClone(source)',
      js: 'window.__useStructuredClone = true;',
    },
    control: {
      label: 'Share direct object reference',
      js: 'window.__useStructuredClone = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useStructuredClone = true;',
  },
  observe: (ctx) => {
    const count = typeof ctx.params.nestedCount === 'number' ? ctx.params.nestedCount : 2;
    const run = (
      ctx.win as unknown as {
        __runIsolation: (n: number) => {
          sourceFirstActive: boolean;
          sourceLength: number;
          targetFirstActive: boolean;
          targetLength: number;
          sameReference: boolean;
        };
      }
    ).__runIsolation;
    return run(count);
  },
  expect: {
    'nested-items-2': {
      params: { nestedCount: 2 },
      treatment: {
        sourceFirstActive: false,
        sourceLength: 2,
        targetFirstActive: true,
        targetLength: 3,
        sameReference: false,
      },
      control: {
        sourceFirstActive: true,
        sourceLength: 3,
        targetFirstActive: true,
        targetLength: 3,
        sameReference: true,
      },
    },
    'nested-items-4': {
      params: { nestedCount: 4 },
      treatment: {
        sourceFirstActive: false,
        sourceLength: 4,
        targetFirstActive: true,
        targetLength: 5,
        sameReference: false,
      },
      control: {
        sourceFirstActive: true,
        sourceLength: 5,
        targetFirstActive: true,
        targetLength: 5,
        sameReference: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
