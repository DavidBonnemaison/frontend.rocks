import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'subpixel-rect-precision-vs-offsetwidth',
  title: 'Dividing 100px into flex columns splits rect width from offsetWidth',
  question:
    'Does dividing a 100px flex row into 3 or 6 equal columns yield fractional getBoundingClientRect().width while offsetWidth stays an integer?',
  kind: 'fixture',
  fixture: {
    html: '<div id="row" class="row"><div class="cell"></div><div class="cell"></div><div class="cell"></div><div class="cell"></div><div class="cell"></div><div class="cell"></div></div>',
    css: 'body { margin: 0; } .row { display: flex; width: 120px; } .cell { flex: 1 1 0%; height: 24px; min-width: 0; background: #38bdf8; }',
  },
  params: {
    columns: {
      kind: 'select',
      label: 'Equal flex columns',
      options: ['3', '6'],
      default: '3',
    },
  },
  variants: {
    treatment: {
      label: '100px row produces fractional column widths',
      css: '.row { width: 100px; }',
    },
    control: {
      label: '120px row produces integer column widths',
      css: '.row { width: 120px; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'width: 100px;',
  },
  observe: (ctx) => {
    const row = ctx.doc.getElementById('row');
    if (!row) throw new Error('missing #row');
    const cols = Number(ctx.params.columns);
    const cells = row.querySelectorAll('.cell');
    cells.forEach((cell, i) => {
      (cell as HTMLElement).style.display = i < cols ? 'block' : 'none';
    });
    const first = cells[0] as HTMLElement | undefined;
    if (!first) throw new Error('missing .cell');
    const rectWidth = Math.round(first.getBoundingClientRect().width * 10) / 10;
    const offsetWidth = first.offsetWidth;
    return {
      rectWidth,
      offsetWidth,
      rectIsFractional: !Number.isInteger(rectWidth),
      offsetIsInteger: Number.isInteger(offsetWidth),
    };
  },
  expect: {
    'three-columns-100px': {
      params: { columns: '3' },
      treatment: {
        rectWidth: 33.3,
        offsetWidth: 33,
        rectIsFractional: true,
        offsetIsInteger: true,
      },
      control: {
        rectWidth: 40,
        offsetWidth: 40,
        rectIsFractional: false,
        offsetIsInteger: true,
      },
    },
    'six-columns-100px': {
      params: { columns: '6' },
      treatment: {
        rectWidth: 16.7,
        offsetWidth: 17,
        rectIsFractional: true,
        offsetIsInteger: true,
      },
      control: {
        rectWidth: 20,
        offsetWidth: 20,
        rectIsFractional: false,
        offsetIsInteger: true,
      },
    },
  },
  viewport: { width: 400, height: 240 },
});
