import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-container-query-inline-size-response',
  title: '@container width queries follow inline-size container width, not viewport width',
  question:
    'With a fixed 1280px viewport, does @container (min-width: 420px) switch a card to two columns at 480px container width and stay one column at 320px when container-type: inline-size is declared?',
  kind: 'fixture',
  fixture: {
    html: `<div class="slot"><article class="card"><div class="thumb"></div><div class="copy"></div></article></div>`,
    css: `
body { margin: 0; }
.slot { width: var(--slotWidth); }
.card { display: grid; grid-template-columns: 1fr; gap: 12px; }
.thumb, .copy { height: 48px; background: #93c5fd; }
@container (min-width: 420px) {
  .card { grid-template-columns: 160px 1fr; }
}`,
  },
  params: {
    slotWidth: {
      kind: 'range',
      label: 'Container slot width',
      min: 240,
      max: 640,
      step: 40,
      default: 320,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Slot declares container-type: inline-size',
      css: `.slot { container-type: inline-size; }`,
    },
    control: {
      label: 'Slot declares no container-type',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'container-type: inline-size;',
  },
  observe: (ctx) => {
    const slot = ctx.doc.querySelector('.slot');
    const card = ctx.doc.querySelector('.card');
    if (!slot || !card) throw new Error('missing fixture elements');
    const slotRect = slot.getBoundingClientRect();
    const tracks = ctx.win.getComputedStyle(card).gridTemplateColumns.trim().split(/\s+/);
    return {
      slotWidth: Math.round(slotRect.width),
      columns: tracks.length,
      blockHeightPositive: Math.round(slotRect.height) > 0,
    };
  },
  expect: {
    'wide-slot-480': {
      params: { slotWidth: 480 },
      treatment: {
        slotWidth: 480,
        columns: 2,
        blockHeightPositive: true,
      },
      control: {
        slotWidth: 480,
        columns: 1,
        blockHeightPositive: true,
      },
    },
    'narrow-slot-320': {
      params: { slotWidth: 320 },
      treatment: {
        slotWidth: 320,
        columns: 1,
        blockHeightPositive: true,
      },
      control: {
        slotWidth: 320,
        columns: 1,
        blockHeightPositive: true,
      },
    },
  },
  viewport: { width: 1280, height: 800 },
});
