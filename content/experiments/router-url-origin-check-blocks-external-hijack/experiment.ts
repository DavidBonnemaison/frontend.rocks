import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'router-url-origin-check-blocks-external-hijack',
  title: 'URL origin check prevents intercepting cross-origin links',
  question:
    'Does comparing parsed URL.origin against base origin prevent intercepting cross-origin links while routing relative links?',
  kind: 'fixture',
  fixture: {
    html: '<nav><a id="ext-link">External</a><a id="rel-link">Guide</a></nav>',
    css: 'body { margin: 0; font-family: sans-serif; } nav { display: flex; gap: 8px; }',
    js: `
window.__run = (targetKind) => {
  const baseUrl = 'https://localhost/docs/intro';
  const baseOrigin = new URL(baseUrl).origin;
  const extLink = document.getElementById('ext-link');
  const relLink = document.getElementById('rel-link');
  extLink.setAttribute('href', 'https://cross.test/login');
  relLink.setAttribute('href', './guide');

  const el = targetKind === 'external' ? extLink : relLink;
  const rawHref = el.getAttribute('href') || '';
  const resolved = new URL(rawHref, baseUrl);
  const isSameOrigin = resolved.origin === baseOrigin;

  let intercepted = false;
  let blockedCrossOrigin = false;
  if (window.__enforceOriginCheck) {
    if (isSameOrigin) {
      intercepted = true;
    } else {
      blockedCrossOrigin = true;
    }
  } else {
    intercepted = true;
  }

  return {
    targetKind,
    resolvedOrigin: resolved.origin,
    baseOrigin,
    isSameOrigin,
    intercepted,
    blockedCrossOrigin,
  };
};
`,
  },
  params: {
    targetKind: {
      kind: 'select',
      label: 'Link Target',
      options: ['external', 'relative'],
      default: 'external',
    },
  },
  variants: {
    treatment: {
      label: 'Require resolved.origin === base.origin before intercepting',
      js: 'window.__enforceOriginCheck = true;',
    },
    control: {
      label: 'Intercept link click without comparing resolved URL origins',
      js: 'window.__enforceOriginCheck = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__enforceOriginCheck = true;',
  },
  observe: async (ctx) => {
    const targetKind = typeof ctx.params.targetKind === 'string' ? ctx.params.targetKind : 'external';
    const runner = (
      ctx.win as unknown as {
        __run: (k: string) => {
          targetKind: string;
          resolvedOrigin: string;
          baseOrigin: string;
          isSameOrigin: boolean;
          intercepted: boolean;
          blockedCrossOrigin: boolean;
        };
      }
    ).__run;
    return runner(targetKind);
  },
  expect: {
    'external-cross-origin': {
      params: { targetKind: 'external' },
      treatment: {
        targetKind: 'external',
        resolvedOrigin: 'https://cross.test',
        baseOrigin: 'https://localhost',
        isSameOrigin: false,
        intercepted: false,
        blockedCrossOrigin: true,
      },
      control: {
        targetKind: 'external',
        resolvedOrigin: 'https://cross.test',
        baseOrigin: 'https://localhost',
        isSameOrigin: false,
        intercepted: true,
        blockedCrossOrigin: false,
      },
    },
    'relative-same-origin': {
      params: { targetKind: 'relative' },
      treatment: {
        targetKind: 'relative',
        resolvedOrigin: 'https://localhost',
        baseOrigin: 'https://localhost',
        isSameOrigin: true,
        intercepted: true,
        blockedCrossOrigin: false,
      },
      control: {
        targetKind: 'relative',
        resolvedOrigin: 'https://localhost',
        baseOrigin: 'https://localhost',
        isSameOrigin: true,
        intercepted: true,
        blockedCrossOrigin: false,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
