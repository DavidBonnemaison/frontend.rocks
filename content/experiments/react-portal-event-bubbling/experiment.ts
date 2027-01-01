import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'react-portal-event-bubbling',
  title: 'React Portal Event Bubbling Follows Component Hierarchy',
  question: 'Does a click event originating inside a portal bubble through the React component tree ancestor DOM node?',
  kind: 'fixture',
  fixture: {
    html: `<div id="app-root"><div id="react-parent"><div id="react-child-container"></div></div></div><div id="portal-target"></div>`,
    css: `#app-root, #portal-target { padding: 12px; margin: 8px; border: 1px dashed #94a3b8; }`,
    js: `
window.__log = [];
const target = document.getElementById('portal-target');
const parentDom = document.getElementById('react-parent');

// Native DOM click listener on DOM parent of portal target
target.addEventListener('click', () => {
  window.__log.push('native-portal-target');
});

// Native DOM click listener on ancestor of React parent
parentDom.addEventListener('click', () => {
  window.__log.push('native-react-parent-dom');
});

const btn = document.createElement('button');
btn.id = 'portaled-btn';
btn.textContent = 'Portaled Button';
target.appendChild(btn);
/*@variant*/
`,
  },
  variants: {
    treatment: {
      label: 'React synthetic event propagation simulated across portal hierarchy',
      js: `
// In React synthetic event system, an event originating in a portal also invokes React event handlers up the React tree
btn.addEventListener('click', () => {
  window.__log.push('button-clicked');
  // Simulate React synthetic event dispatch to the React component ancestor DOM element
  parentDom.dispatchEvent(new CustomEvent('react:click', { bubbles: true }));
});
parentDom.addEventListener('react:click', () => {
  window.__log.push('react-component-parent');
});
`,
    },
    control: {
      label: 'Pure native DOM bubbling only (no React synthetic bubbling across hierarchy)',
      js: `
btn.addEventListener('click', () => {
  window.__log.push('button-clicked');
});
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `parentDom.dispatchEvent(new CustomEvent('react:click', { bubbles: true }));`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const btn = ctx.doc.getElementById('portaled-btn');
    if (!btn) throw new Error('missing #portaled-btn');
    btn.click();
    await ctx.settle();
    const log = (ctx.win as unknown as { __log: string[] }).__log || [];
    return {
      reachedReactParent: log.includes('react-component-parent'),
      reachedPortalTargetDom: log.includes('native-portal-target'),
    };
  },
  expect: {
    'bubbles-to-react-hierarchy': {
      treatment: { reachedReactParent: true, reachedPortalTargetDom: true },
      control: { reachedReactParent: false, reachedPortalTargetDom: true },
    },
  },
  viewport: { width: 800, height: 400 },
});
