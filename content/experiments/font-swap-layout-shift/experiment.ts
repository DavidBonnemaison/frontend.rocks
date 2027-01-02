import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'font-swap-layout-shift',
  title: 'Font metric change shifts subsequent sibling boxes',
  question: 'Does changing font metrics on a heading shift the vertical position of subsequent lines below it?',
  kind: 'fixture',
  fixture: {
    html: `<div id="container">
  <h1 id="target" class="font-target">Sphinx of black quartz, judge my vow.</h1>
  <p id="subsequent">Subsequent line of text positioned below the header.</p>
</div>`,
    css: `
      #container { width: 320px; font-size: 20px; line-height: 1.2; }
      #target.swapped { font-size: 40px; line-height: 1.6; }
      #subsequent { background: #e2e8f0; margin: 0; padding: 4px; }
    `,
    js: `
      window.__triggerFont = () => {
        const target = document.getElementById('target');
        /*@variant*/
      };
    `,
  },
  variants: {
    treatment: {
      label: 'Swap to larger font metrics',
      js: `target.classList.add('swapped');`,
    },
    control: {
      label: 'Keep stable font metrics',
      js: `target.classList.remove('swapped');`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `target.classList.add('swapped');`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const initialTop = ctx.doc.getElementById('subsequent')?.getBoundingClientRect().top ?? 0;
    const trigger = (ctx.win as unknown as { __triggerFont?: () => void }).__triggerFont;
    if (trigger) trigger();
    await ctx.settle();
    const finalTop = ctx.doc.getElementById('subsequent')?.getBoundingClientRect().top ?? 0;
    return {
      shifted: finalTop > initialTop,
    };
  },
  expect: {
    'font-metric-shift-detected': {
      treatment: { shifted: true },
      control: { shifted: false },
    },
  },
  viewport: { width: 800, height: 600 },
});
