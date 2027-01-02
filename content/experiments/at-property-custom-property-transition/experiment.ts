import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'at-property-custom-property-transition',
  title: '@property enables smooth CSS transitions on custom properties',
  question: 'Does registering a custom property with @property allow CSS to smoothly interpolate color values during a transition?',
  kind: 'fixture',
  fixture: {
    html: `<div id="box" class="box">Target Box</div>`,
    css: `
.box {
  width: 150px;
  height: 150px;
  --color-token: rgb(0, 0, 0);
  background-color: var(--color-token);
  transition: --color-token 1s linear;
}
.box.active {
  --color-token: rgb(200, 0, 0);
}
`,
    js: `
window.__trigger = () => {
  const el = document.getElementById('box');
  el.classList.add('active');
};
`
  },
  params: {
    progress: {
      kind: 'range',
      label: 'Delay frames',
      min: 1,
      max: 5,
      step: 1,
      default: 2
    }
  },
  variants: {
    treatment: {
      label: 'Registered with @property',
      css: `
@property --color-token {
  syntax: '<color>';
  inherits: false;
  initial-value: rgb(0, 0, 0);
}
`
    },
    control: {
      label: 'Unregistered custom property',
      css: `/* no @property registered */`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: "syntax: '<color>';"
  },
  observe: async (ctx) => {
    await ctx.settle();
    const trigger = (ctx.win as unknown as { __trigger: () => void }).__trigger;
    trigger();
    
    // Advance animation frame using settle/rAF
    await new Promise<void>((resolve) => {
      ctx.win.requestAnimationFrame(() => {
        ctx.win.requestAnimationFrame(() => {
          resolve();
        });
      });
    });
    
    const box = ctx.doc.getElementById('box');
    if (!box) throw new Error('missing #box');
    
    const computed = ctx.win.getComputedStyle(box).getPropertyValue('--color-token').trim();
    const isIntermediate = computed !== 'rgb(0, 0, 0)' && computed !== 'rgb(200, 0, 0)';
    const isJumped = computed === 'rgb(200, 0, 0)';
    
    return {
      isIntermediate,
      isJumped
    };
  },
  expect: {
    'transition-interpolates': {
      treatment: {
        isIntermediate: true,
        isJumped: false
      },
      control: {
        isIntermediate: false,
        isJumped: true
      }
    }
  },
  viewport: { width: 640, height: 480 }
});
