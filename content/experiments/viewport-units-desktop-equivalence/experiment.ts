import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'viewport-units-desktop-equivalence',
  title: 'Viewport Units Equivalence on Desktop',
  question: 'Do 100vh, 100svh, 100lvh, and 100dvh resolve to identical computed pixel heights on desktop?',
  kind: 'fixture',
  fixture: {
    html: `<div id="box-vh" class="box box-vh"></div>\n<div id="box-svh" class="box box-svh"></div>\n<div id="box-lvh" class="box box-lvh"></div>\n<div id="box-dvh" class="box box-dvh"></div>`,
    css: `
* { box-sizing: border-box; margin: 0; padding: 0; }
.box { width: 50px; position: absolute; top: 0; left: 0; }
.box-vh { height: 100vh; }
.box-lvh { height: 100lvh; }
.box-dvh { height: 100dvh; }
/*@variant*/
`,
  },
  variants: {
    treatment: {
      label: 'Small viewport unit (100svh)',
      css: `.box-svh { height: 100svh; }`,
    },
    control: {
      label: 'Reduced fallback override (80vh)',
      css: `.box-svh { height: 80vh; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `.box-svh { height: 100svh; }`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const vhEl = ctx.doc.getElementById('box-vh');
    const svhEl = ctx.doc.getElementById('box-svh');
    const lvhEl = ctx.doc.getElementById('box-lvh');
    const dvhEl = ctx.doc.getElementById('box-dvh');
    if (!vhEl || !svhEl || !lvhEl || !dvhEl) throw new Error('Elements missing');
    const vh = parseFloat(ctx.win.getComputedStyle(vhEl).height);
    const svh = parseFloat(ctx.win.getComputedStyle(svhEl).height);
    const lvh = parseFloat(ctx.win.getComputedStyle(lvhEl).height);
    const dvh = parseFloat(ctx.win.getComputedStyle(dvhEl).height);
    const svhMatchesVh = Math.abs(vh - svh) < 0.5;
    const lvhMatchesVh = Math.abs(vh - lvh) < 0.5;
    const dvhMatchesVh = Math.abs(vh - dvh) < 0.5;
    return {
      allEqual: svhMatchesVh && lvhMatchesVh && dvhMatchesVh,
      svhMatchesVh,
      lvhMatchesVh,
      dvhMatchesVh,
    };
  },
  expect: {
    'units-identical-on-desktop': {
      treatment: { allEqual: true, svhMatchesVh: true, lvhMatchesVh: true, dvhMatchesVh: true },
      control: { allEqual: false, svhMatchesVh: false, lvhMatchesVh: true, dvhMatchesVh: true },
    },
  },
  viewport: { width: 800, height: 600 },
});
