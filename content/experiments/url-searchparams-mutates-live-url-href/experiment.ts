import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'url-searchparams-mutates-live-url-href',
  title: 'URL.searchParams mutates url.href live unlike standalone URLSearchParams',
  question:
    'Does mutating url.searchParams immediately update url.search and url.href while standalone URLSearchParams leaves url.href unchanged?',
  kind: 'fixture',
  fixture: {
    html: '<pre id="out"></pre>',
    css: 'body { margin: 0; font-family: monospace; } #out { margin: 0; }',
    js: `
window.__run = () => {
  const url = new URL('https://cross.test/search?q=old&page=1');
  const beforeHref = url.href;
  let serializedParams = '';
  if (window.__mutateLiveSearchParams) {
    url.searchParams.set('q', 'a b&c');
    url.searchParams.set('page', '2');
    serializedParams = url.searchParams.toString();
  } else {
    const standalone = new URLSearchParams(url.search);
    standalone.set('q', 'a b&c');
    standalone.set('page', '2');
    serializedParams = standalone.toString();
  }
  document.getElementById('out').textContent = url.href + ' | ' + serializedParams;
  return {
    beforeHref,
    afterSearch: url.search,
    afterHref: url.href,
    serializedParams,
    urlHrefChanged: url.href !== beforeHref,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Mutate live url.searchParams directly',
      js: 'window.__mutateLiveSearchParams = true;',
    },
    control: {
      label: 'Mutate detached new URLSearchParams(url.search)',
      js: 'window.__mutateLiveSearchParams = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__mutateLiveSearchParams = true;',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __run: () => {
          beforeHref: string;
          afterSearch: string;
          afterHref: string;
          serializedParams: string;
          urlHrefChanged: boolean;
        };
      }
    ).__run;
    return runner();
  },
  expect: {
    'live-vs-detached-searchparams': {
      treatment: {
        beforeHref: 'https://cross.test/search?q=old&page=1',
        afterSearch: '?q=a+b%26c&page=2',
        afterHref: 'https://cross.test/search?q=a+b%26c&page=2',
        serializedParams: 'q=a+b%26c&page=2',
        urlHrefChanged: true,
      },
      control: {
        beforeHref: 'https://cross.test/search?q=old&page=1',
        afterSearch: '?q=old&page=1',
        afterHref: 'https://cross.test/search?q=old&page=1',
        serializedParams: 'q=a+b%26c&page=2',
        urlHrefChanged: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
