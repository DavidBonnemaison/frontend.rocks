import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'dom-event-capture-target-bubble-order',
  title: 'Event dispatch runs capture, target, and bubble phases in order',
  question:
    'Does event dispatch invoke capture, target, and bubble listeners in order, and how do stopPropagation() and stopImmediatePropagation() halt it?',
  kind: 'fixture',
  fixture: {
    html: '<div id="outer"><div id="mid"><button id="inner" type="button">Trigger</button></div></div>',
    js: `
const outer = document.getElementById('outer');
const mid = document.getElementById('mid');
const inner = document.getElementById('inner');
window.__bubbles = false;
/*@variant*/
window.__runPropagation = (stopMode) => {
  const log = [];
  const ac = new AbortController();
  const opts = (capture) => ({ capture, signal: ac.signal });

  outer.addEventListener('test-prop', (e) => {
    log.push('outer:capture:' + e.eventPhase);
  }, opts(true));

  mid.addEventListener('test-prop', (e) => {
    log.push('mid:capture:' + e.eventPhase);
  }, opts(true));

  inner.addEventListener('test-prop', (e) => {
    log.push('inner:1:' + e.eventPhase);
    if (stopMode === 'stopPropagation') e.stopPropagation();
    if (stopMode === 'stopImmediatePropagation') e.stopImmediatePropagation();
  }, opts(false));

  inner.addEventListener('test-prop', (e) => {
    log.push('inner:2:' + e.eventPhase);
  }, opts(false));

  mid.addEventListener('test-prop', (e) => {
    log.push('mid:bubble:' + e.eventPhase);
  }, opts(false));

  outer.addEventListener('test-prop', (e) => {
    log.push('outer:bubble:' + e.eventPhase);
  }, opts(false));

  inner.dispatchEvent(new Event('test-prop', { bubbles: Boolean(window.__bubbles) }));
  ac.abort();
  return { log, bubbles: Boolean(window.__bubbles), stopMode };
};
`,
  },
  params: {
    stopMode: {
      kind: 'select',
      label: 'Stop method on inner:1',
      options: ['none', 'stopPropagation', 'stopImmediatePropagation'],
      default: 'none',
    },
  },
  variants: {
    treatment: {
      label: 'Bubbling event (bubbles: true)',
      js: 'window.__bubbles = true;',
    },
    control: {
      label: 'Non-bubbling event (bubbles: false)',
      js: 'window.__bubbles = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__bubbles = true;',
  },
  observe: (ctx) => {
    const stopMode = typeof ctx.params.stopMode === 'string' ? ctx.params.stopMode : 'none';
    const runner = (
      ctx.win as unknown as {
        __runPropagation: (m: string) => { log: string[]; bubbles: boolean; stopMode: string };
      }
    ).__runPropagation;
    return runner(stopMode);
  },
  expect: {
    'bubbles-none': {
      params: { stopMode: 'none' },
      treatment: {
        log: [
          'outer:capture:1',
          'mid:capture:1',
          'inner:1:2',
          'inner:2:2',
          'mid:bubble:3',
          'outer:bubble:3',
        ],
        bubbles: true,
        stopMode: 'none',
      },
      control: {
        log: ['outer:capture:1', 'mid:capture:1', 'inner:1:2', 'inner:2:2'],
        bubbles: false,
        stopMode: 'none',
      },
    },
    'stop-propagation': {
      params: { stopMode: 'stopPropagation' },
      treatment: {
        log: ['outer:capture:1', 'mid:capture:1', 'inner:1:2', 'inner:2:2'],
        bubbles: true,
        stopMode: 'stopPropagation',
      },
      control: {
        log: ['outer:capture:1', 'mid:capture:1', 'inner:1:2', 'inner:2:2'],
        bubbles: false,
        stopMode: 'stopPropagation',
      },
    },
    'stop-immediate-propagation': {
      params: { stopMode: 'stopImmediatePropagation' },
      treatment: {
        log: ['outer:capture:1', 'mid:capture:1', 'inner:1:2'],
        bubbles: true,
        stopMode: 'stopImmediatePropagation',
      },
      control: {
        log: ['outer:capture:1', 'mid:capture:1', 'inner:1:2'],
        bubbles: false,
        stopMode: 'stopImmediatePropagation',
      },
    },
  },
  viewport: { width: 800, height: 400 },
});
