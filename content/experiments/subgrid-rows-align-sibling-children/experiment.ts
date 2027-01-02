import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'subgrid-rows-align-sibling-children',
  title: 'Subgrid Row Alignment Across Sibling Cards',
  question: 'Does subgridded rows align internal child item boundaries across sibling cards spanning the same parent row tracks?',
  kind: 'fixture',
  fixture: {
    html: `
      <div class="grid">
        <article class="card card-a">
          <header class="card-header">Header A with multiple lines of long text to force extra height</header>
          <section class="card-body">Body A short</section>
          <footer class="card-footer">Footer A</footer>
        </article>
        <article class="card card-b">
          <header class="card-header">Header B short</header>
          <section class="card-body">Body B with extra content to verify alignment</section>
          <footer class="card-footer">Footer B</footer>
        </article>
      </div>
    `,
    css: `
      * { box-sizing: border-box; margin: 0; padding: 0; }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, 220px);
        grid-template-rows: repeat(3, auto);
        gap: 16px;
        width: 480px;
      }
      .card {
        grid-row: span 3;
        display: grid;
        padding: var(--card-pad);
        border: 1px solid #ccc;
      }
      .card-header, .card-body, .card-footer {
        padding: 8px;
      }
      .card-header { background: #e0f2fe; }
      .card-body { background: #fef08a; }
      .card-footer { background: #bbf7d0; }
      .card-a .card-header { min-height: 90px; }
      .card-b .card-header { min-height: 24px; }
      .card-a .card-body { min-height: 24px; }
      .card-b .card-body { min-height: 60px; }
    `,
  },
  params: {
    cardPad: {
      kind: 'range',
      label: 'Card padding',
      min: 0,
      max: 20,
      step: 4,
      default: 0,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'With grid-template-rows: subgrid',
      css: `
        .card {
          grid-template-rows: subgrid;
        }
      `,
    },
    control: {
      label: 'Independent grid rows (no subgrid)',
      css: `
        .card {
          grid-template-rows: auto auto auto;
        }
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'grid-template-rows: subgrid;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const headerA = ctx.doc.querySelector('.card-a .card-header');
    const headerB = ctx.doc.querySelector('.card-b .card-header');
    const bodyA = ctx.doc.querySelector('.card-a .card-body');
    const bodyB = ctx.doc.querySelector('.card-b .card-body');
    const footerA = ctx.doc.querySelector('.card-a .card-footer');
    const footerB = ctx.doc.querySelector('.card-b .card-footer');

    if (!headerA || !headerB || !bodyA || !bodyB || !footerA || !footerB) {
      throw new Error('Missing card child elements');
    }

    const rectHA = headerA.getBoundingClientRect();
    const rectHB = headerB.getBoundingClientRect();
    const rectBA = bodyA.getBoundingClientRect();
    const rectBB = bodyB.getBoundingClientRect();
    const rectFA = footerA.getBoundingClientRect();
    const rectFB = footerB.getBoundingClientRect();

    const headerBottomAligned = Math.abs(rectHA.bottom - rectHB.bottom) < 1.5;
    const bodyTopAligned = Math.abs(rectBA.top - rectBB.top) < 1.5;
    const bodyBottomAligned = Math.abs(rectBA.bottom - rectBB.bottom) < 1.5;
    const footerTopAligned = Math.abs(rectFA.top - rectFB.top) < 1.5;

    return {
      headersAligned: headerBottomAligned,
      bodiesAligned: bodyTopAligned && bodyBottomAligned,
      footersAligned: footerTopAligned,
    };
  },
  expect: {
    'subgrid-aligns-internal-boundaries': {
      params: { cardPad: 0 },
      treatment: {
        headersAligned: true,
        bodiesAligned: true,
        footersAligned: true,
      },
      control: {
        headersAligned: false,
        bodiesAligned: false,
        footersAligned: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
