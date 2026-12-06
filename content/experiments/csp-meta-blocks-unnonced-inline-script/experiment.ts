import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'csp-meta-blocks-unnonced-inline-script',
  title: 'Meta CSP nonce blocks unnonced inline script and fires violation',
  question:
    'Does a nonce-based Content-Security-Policy meta element block an unnonced inline script and fire securitypolicyviolation while allowing a nonced script?',
  kind: 'fixture',
  fixture: {
    html: '<div id="lab"></div>',
    css: 'body { margin: 0; font-family: system-ui, sans-serif; }',
    js: `
window.__runCspMeta = () => {
  return new Promise((resolve, reject) => {
    const lab = document.getElementById('lab');
    lab.textContent = '';
    const frame = document.createElement('iframe');
    const cspMeta = window.__enableCspMeta
      ? '<meta http-equiv="Content-Security-Policy" content="script-src \\'nonce-allowed1\\'">'
      : '';
    const openScript = '<' + 'script nonce="allowed1">';
    const closeScript = '</' + 'script>';

    const timer = setTimeout(() => {
      window.removeEventListener('message', onMsg);
      reject(new Error('CSP meta iframe timed out'));
    }, 4000);

    function onMsg(ev) {
      if (ev.source !== frame.contentWindow || !ev.data || ev.data.type !== 'csp-meta-probe') {
        return;
      }
      clearTimeout(timer);
      window.removeEventListener('message', onMsg);
      resolve(ev.data.payload);
    }
    window.addEventListener('message', onMsg);

    const runnerBody = [
      'window.__violations = [];',
      'window.__unnoncedRan = false;',
      'window.__noncedRan = false;',
      'document.addEventListener("securitypolicyviolation", function (e) {',
      '  window.__violations.push({',
      '    isScriptDirective: e.effectiveDirective === "script-src" || e.effectiveDirective === "script-src-elem",',
      '    blockedUri: e.blockedURI,',
      '    disposition: e.disposition',
      '  });',
      '});',
      'var bad = document.createElement("script");',
      'bad.textContent = "window.__unnoncedRan = true;";',
      'document.body.appendChild(bad);',
      'var good = document.createElement("script");',
      'good.setAttribute("nonce", "allowed1");',
      'good.textContent = "window.__noncedRan = true;";',
      'document.body.appendChild(good);',
      'setTimeout(function () {',
      '  parent.postMessage({',
      '    type: "csp-meta-probe",',
      '    payload: {',
      '      unnoncedExecuted: window.__unnoncedRan,',
      '      noncedExecuted: window.__noncedRan,',
      '      violationCount: window.__violations.length,',
      '      firstViolation: window.__violations[0] || null',
      '    }',
      '  }, "*");',
      '}, 50);',
    ].join('\\n');

    frame.srcdoc =
      '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      cspMeta +
      '</head><body>' +
      openScript +
      runnerBody +
      closeScript +
      '</body></html>';
    lab.appendChild(frame);
  });
};
`,
  },
  variants: {
    treatment: {
      label: 'With meta Content-Security-Policy nonce-allowed1',
      js: 'window.__enableCspMeta = true;',
    },
    control: {
      label: 'Without Content-Security-Policy meta element',
      js: 'window.__enableCspMeta = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__enableCspMeta = true;',
  },
  observe: async (ctx) => {
    const runProbe = (
      ctx.win as unknown as {
        __runCspMeta: () => Promise<{
          unnoncedExecuted: boolean;
          noncedExecuted: boolean;
          violationCount: number;
          firstViolation: {
            isScriptDirective: boolean;
            blockedUri: string;
            disposition: string;
          } | null;
        }>;
      }
    ).__runCspMeta;
    return await runProbe();
  },
  expect: {
    'meta-csp-blocks-unnonced': {
      treatment: {
        unnoncedExecuted: false,
        noncedExecuted: true,
        violationCount: 1,
        firstViolation: {
          isScriptDirective: true,
          blockedUri: 'inline',
          disposition: 'enforce',
        },
      },
      control: {
        unnoncedExecuted: true,
        noncedExecuted: true,
        violationCount: 0,
        firstViolation: null,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
