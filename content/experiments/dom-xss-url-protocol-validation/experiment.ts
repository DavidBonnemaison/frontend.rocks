import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'dom-xss-url-protocol-validation',
  title: 'URL protocol allowlist blocks javascript: and data: link sinks',
  question:
    'Does validating parsed URL.protocol against http: and https: block javascript: and data: href values compared to direct setAttribute?',
  kind: 'fixture',
  fixture: {
    html: '<a id="link">Open</a>',
    css: 'body { margin: 0; font-family: sans-serif; } #link { display: inline-block; padding: 8px; }',
    js: `
window.__run = (schemeKind) => {
  const inputs = {
    'javascript-url': 'javascript:void(0)',
    'data-url': 'data:text/html,xss',
  };
  const rawUrl = inputs[schemeKind] || inputs['javascript-url'];
  const link = document.getElementById('link');
  link.removeAttribute('href');

  let accepted = false;
  let parsedProtocol = '';
  if (window.__validateProtocol) {
    const parsed = new URL(rawUrl, 'https://cross.test');
    parsedProtocol = parsed.protocol;
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      link.setAttribute('href', parsed.href);
      accepted = true;
    } else {
      accepted = false;
    }
  } else {
    link.setAttribute('href', rawUrl);
    parsedProtocol = link.protocol;
    accepted = true;
  }

  return {
    schemeKind,
    accepted,
    parsedProtocol,
    anchorProtocol: link.hasAttribute('href') ? link.protocol : '',
    hasHref: link.hasAttribute('href'),
    hrefAttr: link.getAttribute('href'),
  };
};
`,
  },
  params: {
    schemeKind: {
      kind: 'select',
      label: 'Scheme',
      options: ['javascript-url', 'data-url'],
      default: 'javascript-url',
    },
  },
  variants: {
    treatment: {
      label: 'Validate parsed URL.protocol against http:/https: allowlist',
      js: 'window.__validateProtocol = true;',
    },
    control: {
      label: 'Assign raw URL string directly with setAttribute',
      js: 'window.__validateProtocol = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__validateProtocol = true;',
  },
  observe: async (ctx) => {
    const schemeKind =
      typeof ctx.params.schemeKind === 'string' ? ctx.params.schemeKind : 'javascript-url';
    const runner = (
      ctx.win as unknown as {
        __run: (k: string) => {
          schemeKind: string;
          accepted: boolean;
          parsedProtocol: string;
          anchorProtocol: string;
          hasHref: boolean;
          hrefAttr: string | null;
        };
      }
    ).__run;
    return runner(schemeKind);
  },
  expect: {
    'javascript-url': {
      params: { schemeKind: 'javascript-url' },
      treatment: {
        schemeKind: 'javascript-url',
        accepted: false,
        parsedProtocol: 'javascript:',
        anchorProtocol: '',
        hasHref: false,
        hrefAttr: null,
      },
      control: {
        schemeKind: 'javascript-url',
        accepted: true,
        parsedProtocol: 'javascript:',
        anchorProtocol: 'javascript:',
        hasHref: true,
        hrefAttr: 'javascript:void(0)',
      },
    },
    'data-url': {
      params: { schemeKind: 'data-url' },
      treatment: {
        schemeKind: 'data-url',
        accepted: false,
        parsedProtocol: 'data:',
        anchorProtocol: '',
        hasHref: false,
        hrefAttr: null,
      },
      control: {
        schemeKind: 'data-url',
        accepted: true,
        parsedProtocol: 'data:',
        anchorProtocol: 'data:',
        hasHref: true,
        hrefAttr: 'data:text/html,xss',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
