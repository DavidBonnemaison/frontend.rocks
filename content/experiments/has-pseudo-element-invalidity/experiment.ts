import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'has-pseudo-element-invalidity',
  title: 'Pseudo-elements inside :has() fail to match',
  question: 'Does div:has(::before) fail to match a div that has a ::before pseudo-element?',
  kind: 'fixture',
  fixture: {
    html: '<div id="target" class="item">Content</div>',
    css: `
      .item {
        width: 100px;
        height: 50px;
        outline: 0px solid black;
      }
      .item::before {
        content: "icon";
        display: inline-block;
      }
    `,
  },
  variants: {
    treatment: {
      label: 'Selector targeting pseudo-element inside :has()',
      css: `
        .item:has(::before) {
          outline: 4px solid red;
        }
      `,
    },
    control: {
      label: 'Selector targeting element containing normal pseudo-element directly',
      css: `
        .item {
          outline: 4px solid red;
        }
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: ':has(::before)',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const target = ctx.doc.getElementById('target');
    if (!target) throw new Error('missing #target');
    const style = ctx.win.getComputedStyle(target);
    const outlineWidth = style.outlineWidth;
    const outlineStyle = style.outlineStyle;
    return {
      matches: outlineStyle !== 'none' && outlineWidth === '4px',
    };
  },
  expect: {
    'has-pseudo-element-fails': {
      treatment: { matches: false },
      control: { matches: true },
    },
  },
  viewport: { width: 640, height: 320 },
});
