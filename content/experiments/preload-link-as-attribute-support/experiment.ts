import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'preload-link-as-attribute-support',
  title: 'Preload link relList.supports and as destination reflection',
  question: 'Does link.relList.supports("preload") return true while unsupported rel tokens return false and the as attribute reflects on link.as?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"></div>',
    js: `
window.__probePreloadLink = (asValue) => {
  const link = document.createElement('link');
  link.rel = window.__relToken || '';
  if (window.__setAs) {
    link.setAttribute('as', asValue);
  }
  return {
    relToken: link.rel,
    relSupported: link.relList.supports(link.rel),
    asAttr: link.getAttribute('as'),
    asIdl: link.as,
    asMatches: link.as === asValue,
  };
};
`,
  },
  params: {
    asValue: {
      kind: 'select',
      label: 'Preload destination (as)',
      options: ['image', 'style', 'script', 'font', 'fetch'],
      default: 'image',
    },
  },
  variants: {
    treatment: {
      label: 'Preload rel token with valid as destination',
      js: "window.__relToken = 'preload';\nwindow.__setAs = true;",
    },
    control: {
      label: 'Unsupported rel token without as attribute',
      js: "window.__relToken = 'bogus-hint';\nwindow.__setAs = false;",
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "window.__relToken = 'preload';",
  },
  observe: (ctx) => {
    const asValue = typeof ctx.params.asValue === 'string' ? ctx.params.asValue : 'image';
    const probe = (
      ctx.win as unknown as {
        __probePreloadLink: (value: string) => {
          relToken: string;
          relSupported: boolean;
          asAttr: string | null;
          asIdl: string;
          asMatches: boolean;
        };
      }
    ).__probePreloadLink;
    return probe(asValue);
  },
  expect: {
    'preload-as-image': {
      params: { asValue: 'image' },
      treatment: {
        relToken: 'preload',
        relSupported: true,
        asAttr: 'image',
        asIdl: 'image',
        asMatches: true,
      },
      control: {
        relToken: 'bogus-hint',
        relSupported: false,
        asAttr: null,
        asIdl: '',
        asMatches: false,
      },
    },
    'preload-as-script': {
      params: { asValue: 'script' },
      treatment: {
        relToken: 'preload',
        relSupported: true,
        asAttr: 'script',
        asIdl: 'script',
        asMatches: true,
      },
      control: {
        relToken: 'bogus-hint',
        relSupported: false,
        asAttr: null,
        asIdl: '',
        asMatches: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
