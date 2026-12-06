import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'paint-will-change-opacity-stacking',
  title: 'will-change creates stacking contexts without reflow',
  question:
    'Do will-change: opacity and transform create stacking or fixed boundaries without changing layout geometry?',
  kind: 'fixture',
  fixture: {
    html: `<div id="stage" class="stage">
  <section id="card" class="card">
    <div id="badge" class="badge"></div>
    <div id="fixed-chip" class="fixed-chip"></div>
  </section>
  <div id="header" class="header"></div>
  <div id="sibling" class="sibling"></div>
</div>`,
    css: `
body { margin: 0; }
.stage { position: relative; width: 400px; padding: 60px 0 0 60px; box-sizing: border-box; }
.card { position: relative; width: 240px; height: 120px; opacity: 1; background: #e2e8f0; }
.badge { position: relative; z-index: 9999; margin-left: 80px; width: 120px; height: 40px; background: #fca5a5; }
.fixed-chip { position: fixed; top: 0; left: 0; width: 48px; height: 24px; background: #38bdf8; }
.header { position: absolute; top: 60px; left: 140px; z-index: 10; width: 120px; height: 40px; background: #c7d2fe; }
.sibling { width: 240px; height: 32px; margin-top: 16px; background: #cbd5e1; }`,
    js: `
const hint = (window.__params && window.__params.hint) || 'opacity';
document.documentElement.setAttribute('data-hint', String(hint));
window.__run = () => {
  const card = document.getElementById('card');
  const chip = document.getElementById('fixed-chip');
  const sibling = document.getElementById('sibling');
  if (!card || !chip || !sibling) throw new Error('missing elements');
  const cr = card.getBoundingClientRect();
  const chr = chip.getBoundingClientRect();
  const sr = sibling.getBoundingClientRect();
  const hit = document.elementFromPoint(200, 80);
  return {
    willChange: getComputedStyle(card).willChange,
    cardWidth: Math.round(cr.width),
    cardHeight: Math.round(cr.height),
    siblingTop: Math.round(sr.top),
    trapsZIndex: hit ? hit.id === 'header' : false,
    trapsFixed: Math.abs(chr.top - cr.top) < 2 && Math.abs(chr.left - cr.left) < 2,
  };
};`,
  },
  params: {
    hint: {
      kind: 'select',
      label: 'will-change property',
      options: ['opacity', 'transform'],
      default: 'opacity',
    },
  },
  variants: {
    treatment: {
      label: 'Card declares will-change hint',
      css: `
:root[data-hint="opacity"] .card { will-change: opacity; }
:root[data-hint="transform"] .card { will-change: transform; }`,
    },
    control: {
      label: 'Card declares will-change: auto',
      css: '.card { will-change: auto; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: ':root[data-hint="opacity"] .card { will-change: opacity; }',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __run: () => {
          willChange: string;
          cardWidth: number;
          cardHeight: number;
          siblingTop: number;
          trapsZIndex: boolean;
          trapsFixed: boolean;
        };
      }
    ).__run;
    return runner();
  },
  expect: {
    'opacity-stacking-no-reflow': {
      params: { hint: 'opacity' },
      treatment: {
        willChange: 'opacity',
        cardWidth: 240,
        cardHeight: 120,
        siblingTop: 196,
        trapsZIndex: true,
        trapsFixed: false,
      },
      control: {
        willChange: 'auto',
        cardWidth: 240,
        cardHeight: 120,
        siblingTop: 196,
        trapsZIndex: false,
        trapsFixed: false,
      },
    },
    'transform-stacking-and-fixed-no-reflow': {
      params: { hint: 'transform' },
      treatment: {
        willChange: 'transform',
        cardWidth: 240,
        cardHeight: 120,
        siblingTop: 196,
        trapsZIndex: true,
        trapsFixed: true,
      },
      control: {
        willChange: 'auto',
        cardWidth: 240,
        cardHeight: 120,
        siblingTop: 196,
        trapsZIndex: false,
        trapsFixed: false,
      },
    },
  },
  viewport: { width: 640, height: 280 },
});
