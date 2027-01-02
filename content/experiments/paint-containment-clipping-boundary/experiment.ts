import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'paint-containment-clipping-boundary',
  title: 'contain: paint clips overflow and traps fixed descendants',
  question:
    'Does contain: paint clip overflowing descendants at the padding edge and trap position: fixed inside the box?',
  kind: 'fixture',
  fixture: {
    html: `<div id="stage" class="stage">
  <section id="host" class="host">
    <div id="trapped-z" class="trapped-z"></div>
    <div id="overflow-child" class="overflow-child"></div>
    <div id="fixed-child" class="fixed-child"></div>
  </section>
  <div id="header" class="header"></div>
</div>`,
    css: `
body { margin: 0; }
.stage { position: relative; width: 420px; height: 220px; padding: 80px 0 0 80px; box-sizing: border-box; }
.host { position: relative; width: 200px; height: 100px; background: #e2e8f0; }
.trapped-z { position: relative; z-index: 9999; margin-left: 80px; width: 100px; height: 40px; background: #22c55e; }
.overflow-child { position: absolute; top: 20px; left: 230px; width: 40px; height: 40px; background: #f97316; }
.fixed-child { position: fixed; top: 0; left: 0; width: 60px; height: 24px; background: #6366f1; }
.header { position: absolute; top: 80px; left: 160px; z-index: 10; width: 100px; height: 40px; background: #3b82f6; }`,
    js: `
window.__run = () => {
  const host = document.getElementById('host');
  const child = document.getElementById('overflow-child');
  const fixed = document.getElementById('fixed-child');
  if (!host || !child || !fixed) throw new Error('missing elements');
  const hr = host.getBoundingClientRect();
  const cr = child.getBoundingClientRect();
  const fr = fixed.getBoundingClientRect();
  const overflowHit = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2);
  const stackHit = document.elementFromPoint(210, 100);
  return {
    containStyle: getComputedStyle(host).contain,
    overflowClipped: !overflowHit || overflowHit.id !== 'overflow-child',
    fixedTop: Math.round(fr.top),
    fixedLeft: Math.round(fr.left),
    fixedTrappedToHost: Math.abs(fr.top - hr.top) < 2 && Math.abs(fr.left - hr.left) < 2,
    zIndexTrappedBehindHeader: stackHit ? stackHit.id === 'header' : false,
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Host element applies contain: paint',
      css: '.host { contain: paint; }',
    },
    control: {
      label: 'Host element uses contain: none',
      css: '.host { contain: none; }',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'contain: paint;',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __run: () => {
          containStyle: string;
          overflowClipped: boolean;
          fixedTop: number;
          fixedLeft: number;
          fixedTrappedToHost: boolean;
          zIndexTrappedBehindHeader: boolean;
        };
      }
    ).__run;
    return runner();
  },
  expect: {
    'paint-containment-boundary': {
      treatment: {
        containStyle: 'paint',
        overflowClipped: true,
        fixedTop: 80,
        fixedLeft: 80,
        fixedTrappedToHost: true,
        zIndexTrappedBehindHeader: true,
      },
      control: {
        containStyle: 'none',
        overflowClipped: false,
        fixedTop: 0,
        fixedLeft: 0,
        fixedTrappedToHost: false,
        zIndexTrappedBehindHeader: false,
      },
    },
  },
  viewport: { width: 640, height: 280 },
});
