import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'url-searchparams-multi-value-get-vs-getall',
  title: 'URLSearchParams.getAll() keeps multi-value params while get() drops extras',
  question:
    'Does getAll() preserve all repeated query values while get() returns only the first, and does sort() canonicalize order?',
  kind: 'fixture',
  fixture: {
    html: '<pre id="out"></pre>',
    css: 'body { margin: 0; font-family: monospace; } #out { margin: 0; }',
    js: `
window.__run = (tagCount) => {
  const pool = ['css', 'dom', 'url', 'web'];
  const chosen = pool.slice(0, tagCount);
  const query = ['z=9', ...chosen.map((t) => 'tag=' + t), 'a=1'].join('&');
  const params = new URLSearchParams(query);
  params.sort();
  const sortedQuery = params.toString();
  const single = params.get('tag');
  const readValues = window.__useGetAll
    ? params.getAll('tag')
    : (single !== null ? [single] : []);
  document.getElementById('out').textContent = JSON.stringify({ readValues, sortedQuery });
  return {
    tagCount,
    readCount: readValues.length,
    readValues,
    allTagsPreserved: readValues.length === tagCount,
    sortedQuery,
  };
};
`,
  },
  params: {
    tagCount: {
      kind: 'range',
      label: 'Repeated Tag Count',
      min: 2,
      max: 4,
      step: 2,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Read repeated values via getAll() and sort()',
      js: 'window.__useGetAll = true;',
    },
    control: {
      label: 'Read repeated values via get() only',
      js: 'window.__useGetAll = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useGetAll = true;',
  },
  observe: (ctx) => {
    const tagCount = typeof ctx.params.tagCount === 'number' ? ctx.params.tagCount : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          tagCount: number;
          readCount: number;
          readValues: string[];
          allTagsPreserved: boolean;
          sortedQuery: string;
        };
      }
    ).__run;
    return runner(tagCount);
  },
  expect: {
    'multi-tag-2': {
      params: { tagCount: 2 },
      treatment: {
        tagCount: 2,
        readCount: 2,
        readValues: ['css', 'dom'],
        allTagsPreserved: true,
        sortedQuery: 'a=1&tag=css&tag=dom&z=9',
      },
      control: {
        tagCount: 2,
        readCount: 1,
        readValues: ['css'],
        allTagsPreserved: false,
        sortedQuery: 'a=1&tag=css&tag=dom&z=9',
      },
    },
    'multi-tag-4': {
      params: { tagCount: 4 },
      treatment: {
        tagCount: 4,
        readCount: 4,
        readValues: ['css', 'dom', 'url', 'web'],
        allTagsPreserved: true,
        sortedQuery: 'a=1&tag=css&tag=dom&tag=url&tag=web&z=9',
      },
      control: {
        tagCount: 4,
        readCount: 1,
        readValues: ['css'],
        allTagsPreserved: false,
        sortedQuery: 'a=1&tag=css&tag=dom&tag=url&tag=web&z=9',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
