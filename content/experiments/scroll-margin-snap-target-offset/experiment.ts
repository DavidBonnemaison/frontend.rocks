import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'scroll-margin-snap-target-offset',
  title: 'scroll-margin offsets snap target alignment',
  question: 'Does setting scroll-margin-inline-start on a scroll snap target offset the container scrollLeft when snapping to that target?',
  kind: 'fixture',
  fixture: {
    html: `<div id="scroller" class="scroller"><div class="item" id="item-0">0</div><div class="item" id="target">Target</div><div class="item" id="item-2">2</div></div>`,
    css: `
* { box-sizing: border-box; margin: 0; padding: 0; }
.scroller {
  display: flex;
  width: 200px;
  height: 100px;
  overflow-x: scroll;
  scroll-snap-type: x mandatory;
}
.item {
  flex: 0 0 200px;
  width: 200px;
  height: 100px;
  scroll-snap-align: start;
  background: #cbd5e1;
}
#target {
  background: #93c5fd;
}
`
  },
  variants: {
    treatment: {
      label: 'Target has scroll-margin-inline-start: 32px',
      css: `#target { scroll-margin-inline-start: 32px; }`
    },
    control: {
      label: 'Target has no scroll-margin',
      css: `#target { scroll-margin-inline-start: 0px; }`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'scroll-margin-inline-start: 32px;'
  },
  observe: async (ctx) => {
    const scroller = ctx.doc.getElementById('scroller');
    const target = ctx.doc.getElementById('target');
    if (!scroller || !target) throw new Error('missing elements');

    // Scroll close to target and trigger snap settlement
    target.scrollIntoView();
    await ctx.settle();

    return {
      scrollLeft: Math.round(scroller.scrollLeft)
    };
  },
  expect: {
    'scroll-margin-offsets-settled-scroll': {
      treatment: { scrollLeft: 168 },
      control: { scrollLeft: 200 }
    }
  },
  viewport: { width: 800, height: 600 }
});
