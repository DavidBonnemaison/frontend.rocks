import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-anchor-position-tether-offset',
  title: 'CSS anchor() tethers fixed element to anchor box edges in layout',
  question:
    'Does setting position-anchor: --trigger and left: anchor(right); top: anchor(top) place a fixed element at the anchor right/top edge across engines?',
  kind: 'fixture',
  fixture: {
    html: `<div id="anchor" style="position: fixed; left: 40px; top: 50px; width: 100px; height: 40px; anchor-name: --trigger;"></div><div id="tip" style="position: fixed; width: 60px; height: 20px;"></div>`,
    js: `
window.__run = () => {
  const tip = document.getElementById('tip');
  /*@variant*/
  const rect = tip.getBoundingClientRect();
  return {
    left: Math.round(rect.left),
    top: Math.round(rect.top),
  };
};`,
  },
  variants: {
    treatment: {
      label: 'Tether fixed tooltip to --trigger right/top edge via anchor()',
      js: `tip.style.positionAnchor = '--trigger'; tip.style.left = 'anchor(right)'; tip.style.top = 'anchor(top)';`,
    },
    control: {
      label: 'Untethered fixed tooltip pinned at viewport origin (0, 0)',
      js: `tip.style.positionAnchor = 'auto'; tip.style.left = '0px'; tip.style.top = '0px';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `tip.style.positionAnchor = '--trigger';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __run: () => { left: number; top: number } }).__run;
    return run();
  },
  expect: {
    'anchor-tether-edge': {
      treatment: {
        left: 140,
        top: 50,
      },
      control: {
        left: 0,
        top: 0,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
