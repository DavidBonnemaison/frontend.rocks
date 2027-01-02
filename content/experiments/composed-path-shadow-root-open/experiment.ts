import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'composed-path-shadow-root-open',
  title: 'Composed path across open shadow root',
  question: 'Does event.composedPath() retain internal shadow DOM elements when captured at the document level?',
  kind: 'fixture',
  fixture: {
    html: `<div id="host"></div>`,
    js: `
const host = document.getElementById('host');
const shadow = host.attachShadow({ mode: 'open' });
const innerBtn = document.createElement('button');
innerBtn.id = 'inner-btn';
innerBtn.textContent = 'Click me';
shadow.appendChild(innerBtn);

window.__capturedPathIds = [];
document.addEventListener('test-event', (e) => {
  /*@variant*/
});
window.__dispatch = () => {
  innerBtn.dispatchEvent(new CustomEvent('test-event', { bubbles: true, composed: true }));
};
`,
  },
  variants: {
    treatment: {
      label: 'Read composedPath() on composed event',
      js: `
window.__capturedPathIds = e.composedPath().map((node) => {
  if (node instanceof HTMLElement) return node.id || node.tagName.toLowerCase();
  if (node instanceof ShadowRoot) return '#shadow-root';
  if (node === document) return '#document';
  if (node === window) return 'window';
  return 'node';
});
`,
    },
    control: {
      label: 'Only read target element id',
      js: `
window.__capturedPathIds = [e.target ? (e.target.id || e.target.tagName.toLowerCase()) : 'none'];
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `e.composedPath().map`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as unknown as { __dispatch: () => void; __capturedPathIds: string[] };
    win.__dispatch();
    return {
      includesInnerBtn: win.__capturedPathIds.indexOf('inner-btn') !== -1,
      includesHost: win.__capturedPathIds.indexOf('host') !== -1,
    };
  },
  expect: {
    'composed-path-includes-inner': {
      treatment: {
        includesInnerBtn: true,
        includesHost: true,
      },
      control: {
        includesInnerBtn: false,
        includesHost: true,
      },
    },
  },
  viewport: { width: 640, height: 360 },
});
