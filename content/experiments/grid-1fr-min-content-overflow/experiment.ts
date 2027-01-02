import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'grid-1fr-min-content-overflow',
  title: '1fr tracks default to minmax(auto, 1fr) preventing compression below min-content',
  question: 'Does a 1fr grid track refuse to shrink below its unbreakable child width unless minmax(0, 1fr) is explicitly specified?',
  kind: 'fixture',
  fixture: {
    html: '<div id="grid"><div id="item">VERY_LONG_UNBREAKABLE_STRING_CONTENT</div></div>',
    css: `
* { box-sizing: border-box; }
body { margin: 0; padding: 10px; font-family: monospace; font-size: 16px; }
#grid {
  display: grid;
  width: 150px;
  overflow: hidden;
  border: 2px solid #333;
}
#item {
  white-space: nowrap;
  background: #f87171;
}
/*@variant*/`,
  },
  variants: {
    treatment: {
      label: 'grid-template-columns: minmax(0, 1fr)',
      css: '#grid { grid-template-columns: minmax(0, 1fr); }',
    },
    control: {
      label: 'grid-template-columns: 1fr (auto min size)',
      css: '#grid { grid-template-columns: 1fr; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'grid-template-columns: minmax(0, 1fr);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const grid = ctx.doc.getElementById('grid');
    const item = ctx.doc.getElementById('item');
    if (!grid || !item) throw new Error('Missing grid or item');
    const computed = ctx.win.getComputedStyle(grid);
    const colTrack = parseFloat(computed.gridTemplateColumns);
    const itemMinContentWidth = item.scrollWidth;
    return {
      exceedsContainer: colTrack > grid.clientWidth + 1,
      matchesMinContent: colTrack >= itemMinContentWidth - 1,
    };
  },
  expect: {
    'track-width-matches-content-or-container': {
      treatment: {
        exceedsContainer: false,
        matchesMinContent: false,
      },
      control: {
        exceedsContainer: true,
        matchesMinContent: true,
      },
    },
  },
  viewport: { width: 800, height: 400 },
});
