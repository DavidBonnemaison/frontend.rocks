import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'subgrid-out-of-bounds-placement-clamping',
  title: 'Subgrid items placed beyond spanned tracks clamp to boundary',
  question: 'Does placing an item at grid-row: 3 inside a 2-track subgrid clamp it within the spanned boundary instead of creating an implicit track below it?',
  kind: 'fixture',
  fixture: {
    html: `<div id="parent" class="parent-grid">
  <div id="subgrid" class="subgrid-container">
    <div class="item item-1">Item 1</div>
    <div class="item item-2">Item 2</div>
    <div id="item3" class="item item-3">Item 3</div>
  </div>
</div>`,
    css: `
.parent-grid {
  display: grid;
  grid-template-rows: 50px 50px;
  grid-template-columns: 200px;
  height: 200px;
}
.subgrid-container {
  grid-row: 1 / 3;
  grid-column: 1;
}
.item-1 { grid-row: 1; }
.item-2 { grid-row: 2; }
.item-3 { grid-row: 3; }
`,
  },
  variants: {
    treatment: {
      label: 'Using subgrid (grid-template-rows: subgrid)',
      css: `.subgrid-container { display: grid; grid-template-rows: subgrid; }`,
    },
    control: {
      label: 'Standard grid (grid-template-rows: none)',
      css: `.subgrid-container { display: grid; grid-template-rows: 50px 50px; grid-auto-rows: 50px; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'grid-template-rows: subgrid;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const subgrid = ctx.doc.getElementById('subgrid');
    const item3 = ctx.doc.getElementById('item3');
    if (!subgrid || !item3) throw new Error('Missing elements');

    const subgridRect = subgrid.getBoundingClientRect();
    const item3Rect = item3.getBoundingClientRect();

    // If clamped to the subgrid boundary, item3's top will stay within the 2 spanned rows (top at 50px relative to subgrid, i.e., in row 2)
    // If implicit tracks are created (standard grid), item3 will be positioned at row 3 (top at 100px relative to subgrid)
    const relativeTop = Math.round(item3Rect.top - subgridRect.top);
    const relativeBottom = Math.round(item3Rect.bottom - subgridRect.top);

    return {
      relativeTop,
      relativeBottom,
      clampedInsideSubgrid: relativeBottom <= 100,
    };
  },
  expect: {
    'item-clamped-vs-overflow': {
      treatment: {
        relativeTop: 50,
        relativeBottom: 100,
        clampedInsideSubgrid: true,
      },
      control: {
        relativeTop: 100,
        relativeBottom: 150,
        clampedInsideSubgrid: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
