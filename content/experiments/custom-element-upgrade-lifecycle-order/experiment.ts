import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'custom-element-upgrade-lifecycle-order',
  title: 'Custom Element Upgrade Callback Lifecycle Order',
  question: 'When an element already connected to the DOM is upgraded, does customElements.define invoke constructor, attributeChangedCallback, and connectedCallback in that exact sequence?',
  kind: 'fixture',
  fixture: {
    html: '<upgrade-target data-test="initial" id="target">Element Content</upgrade-target>',
    css: '#target { font-family: monospace; padding: 12px; }',
  },
  params: {
    observedAttr: {
      kind: 'select',
      label: 'Observed Attribute',
      options: ['data-test', 'none'],
      default: 'data-test',
    },
  },
  variants: {
    treatment: {
      label: 'Observed attribute configured',
      js: `
        window.__events = [];
        const paramAttr = (window.__params && window.__params.observedAttr) || 'data-test';
        const observed = paramAttr === 'none' ? [] : ['data-test'];
        class UpgradeElement extends HTMLElement {
          static get observedAttributes() {
            return observed;
          }
          constructor() {
            super();
            window.__events.push('constructor');
          }
          attributeChangedCallback(name, oldValue, newValue) {
            window.__events.push('attributeChangedCallback:' + name);
          }
          connectedCallback() {
            window.__events.push('connectedCallback');
          }
        }
        customElements.define('upgrade-target', UpgradeElement);
      `,
    },
    control: {
      label: 'Disconnected before upgrade',
      js: `
        window.__events = [];
        const el = document.getElementById('target');
        if (el && el.parentNode) { el.parentNode.removeChild(el); }
        const paramAttr = (window.__params && window.__params.observedAttr) || 'data-test';
        const observed = paramAttr === 'none' ? [] : ['data-test'];
        class UpgradeElement extends HTMLElement {
          static get observedAttributes() {
            return observed;
          }
          constructor() {
            super();
            window.__events.push('constructor');
          }
          attributeChangedCallback(name, oldValue, newValue) {
            window.__events.push('attributeChangedCallback:' + name);
          }
          connectedCallback() {
            window.__events.push('connectedCallback');
          }
        }
        customElements.define('upgrade-target', UpgradeElement);
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `customElements.define('upgrade-target', UpgradeElement);`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as unknown as { __events?: string[] };
    const events = win.__events || [];
    return {
      sequence: events,
      isUpgraded: Boolean(ctx.doc.querySelector('upgrade-target') instanceof (ctx.win as Window & typeof globalThis).HTMLElement && events.length > 0),
    };
  },
  expect: {
    'upgrade-in-order': {
      params: { observedAttr: 'data-test' },
      treatment: {
        sequence: ['constructor', 'attributeChangedCallback:data-test', 'connectedCallback'],
        isUpgraded: true,
      },
      control: {
        sequence: [],
        isUpgraded: false,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
