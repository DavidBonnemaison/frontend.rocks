import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'test-fidelity-synthetic-event-untrusted',
  title: 'Synthetic dispatchEvent sets isTrusted false and ignores occlusion',
  question:
    'Does synthetic dispatchEvent set isTrusted to false and fire on an obscured button unless a hit-test guard checks elementFromPoint?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><button id="target" type="button">Submit</button><div id="overlay"></div></div>',
    css: `
body { margin: 0; }
#stage { position: relative; width: 240px; height: 80px; }
#target { position: absolute; left: 20px; top: 16px; width: 160px; height: 48px; }
#overlay { position: absolute; inset: 0; background: rgba(15, 23, 42, 0.35); }
`,
    js: `
window.__useHitTestGuard = false;
/*@variant*/
window.__dispatchProbe = (eventType) => {
  const target = document.getElementById('target');
  const rect = target.getBoundingClientRect();
  const cx = Math.floor(rect.left + rect.width / 2);
  const cy = Math.floor(rect.top + rect.height / 2);
  const hit = document.elementFromPoint(cx, cy);
  const hitTargetId = hit ? hit.id : null;

  let listenerFired = false;
  let isTrusted = null;
  const ac = new AbortController();
  target.addEventListener(
    eventType,
    (ev) => {
      listenerFired = true;
      isTrusted = ev.isTrusted;
    },
    { signal: ac.signal }
  );

  const canReach = hit === target || target.contains(hit);
  if (!window.__useHitTestGuard || canReach) {
    const ev =
      eventType === 'keydown'
        ? new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
        : new MouseEvent('click', { bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
  }
  ac.abort();
  return { eventType, hitTargetId, listenerFired, isTrusted };
};
`,
  },
  params: {
    eventType: {
      kind: 'select',
      label: 'Dispatched event type',
      options: ['click', 'keydown'],
      default: 'click',
    },
  },
  variants: {
    treatment: {
      label: 'Hit-test guard checks elementFromPoint before dispatch',
      js: 'window.__useHitTestGuard = true;',
    },
    control: {
      label: 'Direct dispatchEvent bypasses visual occlusion',
      js: 'window.__useHitTestGuard = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useHitTestGuard = true;',
  },
  observe: (ctx) => {
    const eventType = typeof ctx.params.eventType === 'string' ? ctx.params.eventType : 'click';
    const runner = (
      ctx.win as unknown as {
        __dispatchProbe: (t: string) => {
          eventType: string;
          hitTargetId: string | null;
          listenerFired: boolean;
          isTrusted: boolean | null;
        };
      }
    ).__dispatchProbe;
    return runner(eventType);
  },
  expect: {
    'click-obscured': {
      params: { eventType: 'click' },
      treatment: {
        eventType: 'click',
        hitTargetId: 'overlay',
        listenerFired: false,
        isTrusted: null,
      },
      control: {
        eventType: 'click',
        hitTargetId: 'overlay',
        listenerFired: true,
        isTrusted: false,
      },
    },
    'keydown-obscured': {
      params: { eventType: 'keydown' },
      treatment: {
        eventType: 'keydown',
        hitTargetId: 'overlay',
        listenerFired: false,
        isTrusted: null,
      },
      control: {
        eventType: 'keydown',
        hitTargetId: 'overlay',
        listenerFired: true,
        isTrusted: false,
      },
    },
  },
  viewport: { width: 800, height: 400 },
});
