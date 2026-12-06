import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'cascade-layer-order-beats-specificity',
  title: 'Later @layer beats #id specificity and unlayered rules beat layers',
  question: 'Does a low-specificity selector in a later @layer override an #id selector in an earlier layer while unlayered rules override both?',
  kind: 'fixture',
  fixture: {
    html: `<div id="app">
  <div id="layered-cta" class="btn">Layered CTA</div>
  <div id="unlayered-cta" class="btn unlayered">Unlayered CTA</div>
</div>`,
    css: `
body { margin: 0; }
.btn { display: block; box-sizing: border-box; height: 40px; }`,
  },
  params: {
    overrideWidth: {
      kind: 'range',
      label: 'Override Layer Width',
      min: 180,
      max: 320,
      step: 20,
      default: 240,
      unit: 'px',
    },
  },
  variants: {
    treatment: {
      label: 'Rules assigned to ordered @layer blocks plus an unlayered rule',
      css: `@layer base, override;
@layer override {
  .btn { width: var(--overrideWidth); }
}
@layer base {
  #app #layered-cta.btn,
  #app #unlayered-cta.btn { width: 120px; }
}
.unlayered { width: 360px; }`,
    },
    control: {
      label: 'Same rules without @layer (selector specificity resolves conflicts)',
      css: `.btn { width: var(--overrideWidth); }
#app #layered-cta.btn,
#app #unlayered-cta.btn { width: 120px; }
.unlayered { width: 360px; }`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '@layer base, override;',
  },
  observe: (ctx) => {
    const layered = ctx.doc.getElementById('layered-cta');
    const unlayered = ctx.doc.getElementById('unlayered-cta');
    if (!layered || !unlayered) throw new Error('missing cta elements');
    const overrideWidth =
      typeof ctx.params.overrideWidth === 'number' ? ctx.params.overrideWidth : 240;
    const layeredWidth = Math.round(layered.getBoundingClientRect().width);
    const unlayeredWidth = Math.round(unlayered.getBoundingClientRect().width);
    return {
      layeredWidth,
      unlayeredWidth,
      layeredOverrideBeatsId: layeredWidth === overrideWidth,
      unlayeredBeatsLayers: unlayeredWidth === 360,
    };
  },
  expect: {
    'layer-beats-id-at-240': {
      params: { overrideWidth: 240 },
      treatment: {
        layeredWidth: 240,
        unlayeredWidth: 360,
        layeredOverrideBeatsId: true,
        unlayeredBeatsLayers: true,
      },
      control: {
        layeredWidth: 120,
        unlayeredWidth: 120,
        layeredOverrideBeatsId: false,
        unlayeredBeatsLayers: false,
      },
    },
    'layer-beats-id-at-300': {
      params: { overrideWidth: 300 },
      treatment: {
        layeredWidth: 300,
        unlayeredWidth: 360,
        layeredOverrideBeatsId: true,
        unlayeredBeatsLayers: true,
      },
      control: {
        layeredWidth: 120,
        unlayeredWidth: 120,
        layeredOverrideBeatsId: false,
        unlayeredBeatsLayers: false,
      },
    },
  },
  viewport: { width: 800, height: 240 },
});
