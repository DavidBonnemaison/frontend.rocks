import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'shadow-dom-event-retargeting',
  title: 'Event retargeting across shadow DOM boundaries',
  question: 'Does an event originating inside a shadow root retarget its event.target to the host element when observed by an outer document listener?',
  kind: 'fixture',
  fixture: {
    html: '<div id="host"></div>',
    css: '#host { display: block; margin: 20px; }',
    js: `
const host = document.getElementById('host');
/*@variant*/
window.__dispatchAndRecord = () => {
  let docTargetId = null;
  let innerTargetId = null;
  const onDocClick = (e) => {
    docTargetId = e.target ? (e.target.id || e.target.tagName.toLowerCase()) : null;
  };
  document.addEventListener('click', onDocClick, { once: true });
  const btn = host.shadowRoot ? host.shadowRoot.getElementById('inner-btn') : host.querySelector('#inner-btn');
  if (btn) {
    btn.addEventListener('click', (e) => {
      innerTargetId = e.target ? (e.target.id || e.target.tagName.toLowerCase()) : null;
    }, { once: true });
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
  }
  return { docTargetId, innerTargetId };
};
`
  },
  params: {
    composed: {
      kind: 'toggle',
      label: 'Composed event',
      default: true
    }
  },
  variants: {
    treatment: {
      label: 'Inner button inside open shadow root',
      js: `
const shadow = host.attachShadow({ mode: 'open' });
shadow.innerHTML = '<button id="inner-btn">Inner Action</button>';
`
    },
    control: {
      label: 'Inner button in light DOM (no shadow root)',
      js: `
host.innerHTML = '<button id="inner-btn">Inner Action</button>';
`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: "host.attachShadow({ mode: 'open' });"
  },
  observe: async (ctx) => {
    await ctx.settle();
    const fn = (ctx.win as unknown as { __dispatchAndRecord: () => { docTargetId: string | null; innerTargetId: string | null } }).__dispatchAndRecord;
    const result = fn();
    return result;
  },
  expect: {
    'retargeted-to-host': {
      params: { composed: true },
      treatment: { docTargetId: 'host', innerTargetId: 'inner-btn' },
      control: { docTargetId: 'inner-btn', innerTargetId: 'inner-btn' }
    }
  },
  viewport: { width: 600, height: 400 }
});
