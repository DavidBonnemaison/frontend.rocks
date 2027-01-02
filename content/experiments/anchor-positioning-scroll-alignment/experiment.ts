import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'anchor-positioning-scroll-alignment',
  title: 'CSS Anchor Positioning Scroll Alignment',
  question: 'Does native CSS anchor positioning track the anchor box precisely during scroll without JS intervention?',
  kind: 'fixture',
  fixture: {
    html: `
<div id="scroller" class="scroller">
  <div class="spacer-top"></div>
  <div id="anchor" class="anchor">Anchor Box</div>
  <div class="spacer-bottom"></div>
</div>
<div id="tooltip" class="tooltip">Tooltip</div>
`,
    css: `
* { box-sizing: border-box; margin: 0; padding: 0; }
body { overflow: hidden; }
.scroller {
  width: 320px;
  height: 240px;
  overflow-y: scroll;
  border: 0;
  position: relative;
}
.spacer-top { height: 160px; }
.spacer-bottom { height: 600px; }
.anchor {
  anchor-name: --my-anchor;
  width: 140px;
  height: 50px;
  background: #3b82f6;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.tooltip {
  position: fixed;
  width: 140px;
  height: 40px;
  background: #ef4444;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}
`,
  },
  params: {
    scrollTop: {
      kind: 'range',
      label: 'Scroll Offset',
      min: 0,
      max: 120,
      step: 10,
      default: 60,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Native CSS anchor-positioning declared',
      css: `
.tooltip {
  position-anchor: --my-anchor;
  position-area: bottom span-all;
  margin-top: 8px;
}
`,
    },
    control: {
      label: 'No anchor positioning (static fixed top/left)',
      css: `
.tooltip {
  top: 218px;
  left: 0px;
}
`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'position-anchor: --my-anchor;',
  },
  observe: async (ctx) => {
    const scroller = ctx.doc.getElementById('scroller');
    const anchor = ctx.doc.getElementById('anchor');
    const tooltip = ctx.doc.getElementById('tooltip');
    if (!scroller || !anchor || !tooltip) throw new Error('Missing elements');

    const targetScroll = ctx.params && typeof ctx.params.scrollTop === 'number'
      ? ctx.params.scrollTop
      : 60;

    scroller.scrollTop = targetScroll;
    await ctx.settle();

    const anchorRect = anchor.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();

    // Check if tooltip stays precisely 8px below the anchor and aligned horizontally
    const deltaY = Math.round(tooltipRect.top - anchorRect.bottom);
    const deltaX = Math.round(tooltipRect.left - anchorRect.left);

    return {
      aligned: deltaY === 8 && deltaX === 0,
      gapY: deltaY,
    };
  },
  expect: {
    'aligned-at-scroll-60': {
      params: { scrollTop: 60 },
      treatment: { aligned: true, gapY: 8 },
      control: { aligned: false, gapY: 68 },
    },
    'aligned-at-scroll-100': {
      params: { scrollTop: 100 },
      treatment: { aligned: true, gapY: 8 },
      control: { aligned: false, gapY: 108 },
    },
  },
  viewport: { width: 640, height: 480 },
});
