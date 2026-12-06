import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'csp-script-nonce-attribute-hidden-from-dom',
  title: 'CSP header hides script nonce attribute while preserving IDL property',
  question:
    'Does a header-delivered Content-Security-Policy hide script.getAttribute("nonce") as an empty string while preserving script.nonce?',
  kind: 'network',
  network: {
    mode: 'server',
    routes: [
      {
        id: 'with-csp',
        origin: 'self',
        method: 'GET',
        path: '/with-csp',
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "script-src 'nonce-abc123' 'nonce-r4nd0m99'",
        },
        body: '<!DOCTYPE html><html><head><meta charset="utf-8"><title>With CSP</title></head><body><script id="s-abc123" nonce="abc123"></script><script id="s-r4nd0m99" nonce="r4nd0m99"></script></body></html>',
      },
      {
        id: 'without-csp',
        origin: 'self',
        method: 'GET',
        path: '/without-csp',
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
        },
        body: '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Without CSP</title></head><body><script id="s-abc123" nonce="abc123"></script><script id="s-r4nd0m99" nonce="r4nd0m99"></script></body></html>',
      },
    ],
  },
  fixture: {
    html: '<div id="stage"></div>',
    css: 'body { margin: 0; font-family: system-ui, sans-serif; }',
    js: `
window.__runProbe = (nonceVal) => {
  return new Promise((resolve) => {
    const stage = document.getElementById('stage');
    stage.textContent = '';
    const frame = document.createElement('iframe');
    const docPath = window.__docPath || '/without-csp';
    frame.addEventListener(
      'load',
      () => {
        const doc = frame.contentDocument;
        const scriptEl = doc ? doc.getElementById('s-' + nonceVal) : null;
        const attrNonce = scriptEl ? scriptEl.getAttribute('nonce') : null;
        const idlNonce = scriptEl ? scriptEl.nonce : null;
        const cssSelectorMatches = doc
          ? doc.querySelector('script[nonce="' + nonceVal + '"]') !== null
          : false;
        resolve({
          attrNonce,
          idlNonce,
          cssSelectorMatches,
          attributeHidden: attrNonce === '',
          idlMatchesNonce: idlNonce === nonceVal,
        });
      },
      { once: true }
    );
    frame.src =
      window.__origins.self + '/__api/csp-script-nonce-attribute-hidden-from-dom' + docPath;
    stage.appendChild(frame);
  });
};
`,
  },
  params: {
    nonceVal: {
      kind: 'select',
      label: 'Nonce Attribute Value',
      options: ['abc123', 'r4nd0m99'],
      default: 'abc123',
    },
  },
  variants: {
    treatment: {
      label: 'Document served with Content-Security-Policy header',
      js: "window.__docPath = '/with-csp';",
    },
    control: {
      label: 'Document served without Content-Security-Policy header',
      js: "window.__docPath = '/without-csp';",
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "window.__docPath = '/with-csp';",
  },
  observe: async (ctx) => {
    const nonceVal = typeof ctx.params.nonceVal === 'string' ? ctx.params.nonceVal : 'abc123';
    const runProbe = (
      ctx.win as unknown as {
        __runProbe: (n: string) => Promise<{
          attrNonce: string | null;
          idlNonce: string | null;
          cssSelectorMatches: boolean;
          attributeHidden: boolean;
          idlMatchesNonce: boolean;
        }>;
      }
    ).__runProbe;
    return await runProbe(nonceVal);
  },
  expect: {
    'nonce-abc123': {
      params: { nonceVal: 'abc123' },
      treatment: {
        attrNonce: '',
        idlNonce: 'abc123',
        cssSelectorMatches: false,
        attributeHidden: true,
        idlMatchesNonce: true,
      },
      control: {
        attrNonce: 'abc123',
        idlNonce: 'abc123',
        cssSelectorMatches: true,
        attributeHidden: false,
        idlMatchesNonce: true,
      },
    },
    'nonce-r4nd0m99': {
      params: { nonceVal: 'r4nd0m99' },
      treatment: {
        attrNonce: '',
        idlNonce: 'r4nd0m99',
        cssSelectorMatches: false,
        attributeHidden: true,
        idlMatchesNonce: true,
      },
      control: {
        attrNonce: 'r4nd0m99',
        idlNonce: 'r4nd0m99',
        cssSelectorMatches: true,
        attributeHidden: false,
        idlMatchesNonce: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
