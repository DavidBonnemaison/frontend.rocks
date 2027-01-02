import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'scroll-padding-offsets-snap-position',
  title: 'scroll-padding offsets snap landing position',
  question: 'Does scroll-padding on a scroll container offset the scroll position when snapping to an aligned child?',
  kind: 'fixture',
  fixture: {
    html: `<div id="scroller" class="scroller">
  <div class="spacer"></div>
  <div id="target" class="item">1</div>
  <div class="item">2</div>
  <div class="item">3</div>
</div>`,
    css: `
* { box-sizing: border-box; margin: 0; padding: 0; }
.scroller {
  width: 200px;
  height: 100px;
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
}
.spacer {
  flex: 0 0 100px;
  width: 100px;
  height: 100px;
  background: #f1f5f9;
}
.item {
  flex: 0 0 160px;
  width: 160px;
  height: 100px;
  scroll-snap-align: start;
  background: #93c5fd;
  border-right: 2px solid #1e40af;
}`,
  },
  variants: {
    treatment: {
      label: 'With scroll-padding-left: 40px',
      css: `.scroller { scroll-padding-left: 40px; }`,
    },
    control: {
      label: 'With scroll-padding-left: 0px',
      css: `.scroller { scroll-padding-left: 0px; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'scroll-padding-left: 40px;',
  },
  observe: async (ctx) => {
    const target = ctx.doc.getElementById('target');
    if (!target) throw new Error('missing #target');
    target.scrollIntoView();
    await ctx.settle();
    const scroller = ctx.doc.getElementById('scroller');
    if (!scroller) throw new Error('missing #scroller');
    return {
      scrollLeft: Math.round(scroller.scrollLeft),
    };
  },
  expect: {
    'scroll-padding-offsets-landing': {
      treatment: { scrollLeft: 60 },
      control: { scrollLeft: 100 },
    },
  },
  viewport: { width: 640, height: 320 },
});
