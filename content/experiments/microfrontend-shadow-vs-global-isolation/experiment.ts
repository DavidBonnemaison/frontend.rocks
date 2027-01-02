import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'microfrontend-shadow-vs-global-isolation',
  title: 'Shadow DOM Style Scoping vs Shared Window Global',
  question: 'Does attaching an open ShadowRoot block outer document CSS selectors while still sharing the same window global object?',
  kind: 'fixture',
  fixture: {
    html: `<div id="host"></div>`,
    css: `
      .widget {
        background-color: rgb(255, 0, 0);
        color: rgb(255, 255, 255);
        padding: 8px;
      }
    `,
    js: `
      window.__mfeShared = 'host';
    `,
  },
  variants: {
    treatment: {
      label: 'Remote widget mounted inside open ShadowRoot',
      js: `
        const host = document.getElementById('host');
        let target = host;
        target = host.attachShadow({ mode: 'open' });
        const widget = document.createElement('div');
        widget.className = 'widget';
        widget.textContent = 'Remote Widget';
        target.appendChild(widget);
        window.__mfeShared = 'remote';
      `,
    },
    control: {
      label: 'Remote widget mounted directly in host light DOM',
      js: `
        const host = document.getElementById('host');
        const widget = document.createElement('div');
        widget.className = 'widget';
        widget.textContent = 'Remote Widget';
        host.appendChild(widget);
        window.__mfeShared = 'remote';
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `target = host.attachShadow({ mode: 'open' });`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const host = ctx.doc.getElementById('host');
    if (!host) throw new Error('Missing host');
    const widget = host.shadowRoot
      ? host.shadowRoot.querySelector('.widget')
      : host.querySelector('.widget');
    if (!widget) throw new Error('Missing widget');
    const bg = ctx.win.getComputedStyle(widget).backgroundColor;
    const shared = (ctx.win as unknown as { __mfeShared?: string }).__mfeShared ?? null;
    return {
      hostCssBlocked: bg !== 'rgb(255, 0, 0)',
      windowGlobalShared: shared === 'remote',
    };
  },
  expect: {
    'shadow-blocks-css-not-window': {
      treatment: { hostCssBlocked: true, windowGlobalShared: true },
      control: { hostCssBlocked: false, windowGlobalShared: true },
    },
  },
  viewport: { width: 640, height: 240 },
});
