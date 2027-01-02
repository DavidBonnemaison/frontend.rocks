import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'shadow-root-style-encapsulation',
  title: 'Document selectors do not penetrate shadow roots',
  question: 'Does a document-level class selector match an element inside an attached shadow root?',
  kind: 'fixture',
  fixture: {
    html: '<div id="host"><button id="light-btn" class="btn">Light Button</button></div>',
    css: '.btn { color: rgb(255, 0, 0); } button { color: rgb(0, 0, 0); }',
  },
  variants: {
    treatment: {
      label: 'Button inside shadow root',
      js: `
const host = document.getElementById('host');
const shadow = host.attachShadow({ mode: 'open' });
const btn = document.createElement('button');
btn.id = 'target-btn';
btn.className = 'btn';
btn.textContent = 'Shadow Button';
shadow.appendChild(btn);
`,
    },
    control: {
      label: 'Button in light DOM',
      js: `
const host = document.getElementById('host');
const btn = document.createElement('button');
btn.id = 'target-btn';
btn.className = 'btn';
btn.textContent = 'Light Button Target';
host.appendChild(btn);
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'attachShadow({ mode: \'open\' })',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const host = ctx.doc.getElementById('host');
    if (!host) throw new Error('missing #host');
    const shadowRoot = host.shadowRoot;
    const target = shadowRoot
      ? shadowRoot.getElementById('target-btn')
      : ctx.doc.getElementById('target-btn');
    if (!target) throw new Error('missing #target-btn');
    const color = ctx.win.getComputedStyle(target).color;
    return { color };
  },
  expect: {
    'document-class-does-not-style-shadow': {
      treatment: { color: 'rgb(0, 0, 0)' },
      control: { color: 'rgb(255, 0, 0)' },
    },
  },
  viewport: { width: 800, height: 400 },
});
