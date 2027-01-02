import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'cssom-style-mutation-reflects-computed',
  title: 'Inline CSSOM style mutations reflect immediately in getComputedStyle',
  question: 'Does writing to element.style synchronously update the CSSOM inline style attribute and getComputedStyle() result?',
  kind: 'fixture',
  fixture: {
    html: '<div id="box" style="color: rgb(0, 0, 0);">Node</div>',
    css: '#box { font-family: monospace; padding: 12px; }',
    js: `
const box = document.getElementById('box');
/*@variant*/
`,
  },
  variants: {
    treatment: {
      label: 'Mutate box.style.color via CSSOM',
      js: `box.style.color = 'rgb(200, 30, 30)';`,
    },
    control: {
      label: 'Leave initial inline CSSOM unchanged',
      js: `box.dataset.unchanged = 'true';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `box.style.color = 'rgb(200, 30, 30)';`,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const box = ctx.doc.getElementById('box');
    if (!box) throw new Error('Missing #box');
    return {
      computedColor: ctx.win.getComputedStyle(box).color,
      inlineColor: box.style.color,
    };
  },
  expect: {
    'cssom-mutation-updates-computed-color': {
      treatment: {
        computedColor: 'rgb(200, 30, 30)',
        inlineColor: 'rgb(200, 30, 30)',
      },
      control: {
        computedColor: 'rgb(0, 0, 0)',
        inlineColor: 'rgb(0, 0, 0)',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
