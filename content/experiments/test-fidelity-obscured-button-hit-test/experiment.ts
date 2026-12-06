import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'test-fidelity-obscured-button-hit-test',
  title: 'elementFromPoint detects backdrop occlusion that dispatchEvent misses',
  question:
    'Does document.elementFromPoint() detect an overlapping pointer-events: auto backdrop covering a button while synthetic dispatchEvent still fires?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"><button id="submit" type="button">Submit</button><div id="backdrop"></div></div>',
    css: `
body { margin: 0; }
#stage { position: relative; width: 240px; height: 80px; }
#submit { position: absolute; left: 20px; top: 16px; width: 160px; height: 48px; }
#backdrop { position: absolute; inset: 0; pointer-events: auto; background: rgba(15, 23, 42, 0.35); }
`,
  },
  variants: {
    treatment: {
      label: 'Backdrop sets pointer-events: none (button hit-tested)',
      css: '#backdrop { pointer-events: none; }',
    },
    control: {
      label: 'Backdrop keeps pointer-events: auto (button obscured)',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'pointer-events: none;',
  },
  observe: (ctx) => {
    const submit = ctx.doc.getElementById('submit');
    if (!submit) throw new Error('missing submit button');
    const rect = submit.getBoundingClientRect();
    const cx = Math.floor(rect.left + rect.width / 2);
    const cy = Math.floor(rect.top + rect.height / 2);
    const hit = ctx.doc.elementFromPoint(cx, cy);

    let domDispatchFired = false;
    let domIsTrusted: boolean | null = null;
    const win = ctx.win as unknown as typeof globalThis;
    const ac = new win.AbortController();
    submit.addEventListener(
      'click',
      (ev) => {
        domDispatchFired = true;
        domIsTrusted = ev.isTrusted;
      },
      { signal: ac.signal }
    );
    submit.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
    ac.abort();

    return {
      hitElementId: hit ? hit.id : null,
      hitReachable: hit === submit,
      domDispatchFired,
      domIsTrusted,
    };
  },
  expect: {
    'backdrop-pointer-events': {
      treatment: {
        hitElementId: 'submit',
        hitReachable: true,
        domDispatchFired: true,
        domIsTrusted: false,
      },
      control: {
        hitElementId: 'backdrop',
        hitReachable: false,
        domDispatchFired: true,
        domIsTrusted: false,
      },
    },
  },
  viewport: { width: 800, height: 400 },
});
