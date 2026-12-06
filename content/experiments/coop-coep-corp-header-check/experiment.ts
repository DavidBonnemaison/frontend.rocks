import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'coop-coep-corp-header-check',
  title: 'Response headers expose COOP, COEP, and CORP policy values',
  question:
    'Do Response headers preserve normalized COOP, COEP, and CORP values when present while missing COEP leaves the pair incomplete?',
  kind: 'fixture',
  fixture: {
    html: '<div id="headers"><span id="status"></span></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (coepValue) => {
  const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
  if (window.__includeCoepAndCorp) {
    headers['Cross-Origin-Embedder-Policy'] = coepValue;
    headers['Cross-Origin-Resource-Policy'] = 'cross-origin';
  }
  const res = new Response('', { headers });
  const coop = res.headers.get('cross-origin-opener-policy') || 'none';
  const coep = res.headers.get('cross-origin-embedder-policy') || 'none';
  const corp = res.headers.get('cross-origin-resource-policy') || 'none';
  const coepCompatible = coep === 'require-corp' || coep === 'credentialless';
  const isolationHeaderPairValid = coop === 'same-origin' && coepCompatible;

  document.getElementById('status').textContent = isolationHeaderPairValid ? 'pair-valid' : 'incomplete';

  return {
    coop,
    coep,
    corp,
    isolationHeaderPairValid,
  };
};
`,
  },
  params: {
    coepPolicy: {
      kind: 'select',
      label: 'COEP Policy',
      options: ['require-corp', 'credentialless'],
      default: 'require-corp',
    },
  },
  variants: {
    treatment: {
      label: 'Response includes COOP same-origin, COEP, and CORP',
      js: 'window.__includeCoepAndCorp = true;',
    },
    control: {
      label: 'Response omits COEP and CORP headers',
      js: 'window.__includeCoepAndCorp = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__includeCoepAndCorp = true;',
  },
  observe: async (ctx) => {
    const coepPolicy =
      typeof ctx.params.coepPolicy === 'string' ? ctx.params.coepPolicy : 'require-corp';
    const runner = (
      ctx.win as unknown as {
        __run: (coep: string) => {
          coop: string;
          coep: string;
          corp: string;
          isolationHeaderPairValid: boolean;
        };
      }
    ).__run;
    return runner(coepPolicy);
  },
  expect: {
    'coop-coep-require-corp': {
      params: { coepPolicy: 'require-corp' },
      treatment: {
        coop: 'same-origin',
        coep: 'require-corp',
        corp: 'cross-origin',
        isolationHeaderPairValid: true,
      },
      control: {
        coop: 'same-origin',
        coep: 'none',
        corp: 'none',
        isolationHeaderPairValid: false,
      },
    },
    'coop-coep-credentialless': {
      params: { coepPolicy: 'credentialless' },
      treatment: {
        coop: 'same-origin',
        coep: 'credentialless',
        corp: 'cross-origin',
        isolationHeaderPairValid: true,
      },
      control: {
        coop: 'same-origin',
        coep: 'none',
        corp: 'none',
        isolationHeaderPairValid: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
