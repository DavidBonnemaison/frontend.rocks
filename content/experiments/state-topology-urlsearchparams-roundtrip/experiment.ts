import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'state-topology-urlsearchparams-roundtrip',
  title: 'URLSearchParams roundtrip coerces numeric and boolean values to strings',
  question:
    'Does serializing state through URLSearchParams coerce number and boolean values to strings on readback, unlike an in-memory object?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: 'body { margin: 0; font-family: monospace; }',
    js: `
window.__runRoundtrip = () => {
  const input = { page: 2, active: true };
  if (window.__useUrlParams) {
    const params = new URLSearchParams();
    params.set('page', input.page);
    params.set('active', input.active);
    const parsed = new URLSearchParams(params.toString());
    const pageVal = parsed.get('page');
    const activeVal = parsed.get('active');
    return {
      serialized: params.toString(),
      pageType: typeof pageVal,
      activeType: typeof activeVal,
      pageMatchesStrictNumber: pageVal === 2,
      activeMatchesStrictBoolean: activeVal === true,
    };
  }
  const memoryCopy = { page: input.page, active: input.active };
  return {
    serialized: '',
    pageType: typeof memoryCopy.page,
    activeType: typeof memoryCopy.active,
    pageMatchesStrictNumber: memoryCopy.page === 2,
    activeMatchesStrictBoolean: memoryCopy.active === true,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Roundtrip via URLSearchParams',
      js: 'window.__useUrlParams = true;',
    },
    control: {
      label: 'Store typed values in memory',
      js: 'window.__useUrlParams = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useUrlParams = true;',
  },
  observe: (ctx) => {
    const run = (
      ctx.win as unknown as {
        __runRoundtrip: () => {
          serialized: string;
          pageType: string;
          activeType: string;
          pageMatchesStrictNumber: boolean;
          activeMatchesStrictBoolean: boolean;
        };
      }
    ).__runRoundtrip;
    return run();
  },
  expect: {
    'urlsearchparams-string-coercion': {
      treatment: {
        serialized: 'page=2&active=true',
        pageType: 'string',
        activeType: 'string',
        pageMatchesStrictNumber: false,
        activeMatchesStrictBoolean: false,
      },
      control: {
        serialized: '',
        pageType: 'number',
        activeType: 'boolean',
        pageMatchesStrictNumber: true,
        activeMatchesStrictBoolean: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
