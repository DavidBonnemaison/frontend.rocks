import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'cascade-layer-important-reverses-order',
  title: '!important flips @layer precedence to the earliest layer',
  question: 'Does an !important declaration in an earlier @layer override !important in a later @layer and unlayered !important?',
  kind: 'fixture',
  fixture: {
    html: `<div id="layered-box" class="box">Layered</div>
<div id="unlayered-box" class="box unlayered">Unlayered</div>`,
    css: `
body { margin: 0; }
.box { display: block; box-sizing: border-box; height: 40px; }`,
  },
  variants: {
    treatment: {
      label: '!important rules across ordered layers and unlayered styles',
      css: `@layer reset, overrides;
@layer overrides {
  #layered-box.box,
  #unlayered-box.box { width: 280px !important; }
}
@layer reset {
  .box { width: 140px !important; }
}
.unlayered { width: 320px !important; }`,
    },
    control: {
      label: 'Normal (non-important) rules in the same @layer order',
      css: `@layer reset, overrides;
@layer overrides {
  #layered-box.box,
  #unlayered-box.box { width: 280px; }
}
@layer reset {
  .box { width: 140px; }
}
.unlayered { width: 320px; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '@layer reset, overrides;',
  },
  observe: (ctx) => {
    const layered = ctx.doc.getElementById('layered-box');
    const unlayered = ctx.doc.getElementById('unlayered-box');
    if (!layered || !unlayered) throw new Error('missing box elements');
    const layeredWidth = Math.round(layered.getBoundingClientRect().width);
    const unlayeredWidth = Math.round(unlayered.getBoundingClientRect().width);
    return {
      layeredWidth,
      unlayeredWidth,
      earlierLayerImportantWins: layeredWidth === 140,
      earlierLayerImportantBeatsUnlayeredImportant: unlayeredWidth === 140,
    };
  },
  expect: {
    'important-reverses-layer-order': {
      treatment: {
        layeredWidth: 140,
        unlayeredWidth: 140,
        earlierLayerImportantWins: true,
        earlierLayerImportantBeatsUnlayeredImportant: true,
      },
      control: {
        layeredWidth: 280,
        unlayeredWidth: 320,
        earlierLayerImportantWins: false,
        earlierLayerImportantBeatsUnlayeredImportant: false,
      },
    },
  },
  viewport: { width: 800, height: 240 },
});
