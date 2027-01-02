import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'font-size-adjust-layout-shift',
  title: 'size-adjust scales fallback glyph advance and line count',
  question: 'Does a @font-face size-adjust descriptor scale glyph metrics and change the rendered text height relative to an unadjusted fallback?',
  kind: 'fixture',
  fixture: {
    html: `<div id="container">
  <p id="target" class="text target">Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.</p>
  <p id="ref" class="text ref">Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.</p>
</div>`,
    css: `
@font-face {
  font-family: 'RefFallback';
  src: local('Liberation Sans'), local('DejaVu Sans'), local('Arial'), local('Helvetica');
  size-adjust: 100%;
}
#container {
  width: 280px;
  padding: 12px;
  background: #f8fafc;
}
.text {
  font-size: 20px;
  line-height: 1.2;
  margin: 0 0 12px 0;
}
.ref {
  font-family: 'RefFallback', sans-serif;
}
/*@variant*/
`,
  },
  variants: {
    treatment: {
      label: 'Fallback calibrated with size-adjust: 60%',
      css: `@font-face {
  font-family: 'ScaledFallback';
  src: local('Liberation Sans'), local('DejaVu Sans'), local('Arial'), local('Helvetica');
  size-adjust: 60%;
}
.target {
  font-family: 'ScaledFallback', sans-serif;
}`,
    },
    control: {
      label: 'Unadjusted fallback font (size-adjust: 100%)',
      css: `@font-face {
  font-family: 'ScaledFallback';
  src: local('Liberation Sans'), local('DejaVu Sans'), local('Arial'), local('Helvetica');
  size-adjust: 100%;
}
.target {
  font-family: 'ScaledFallback', sans-serif;
}`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'size-adjust: 60%;',
  },
  observe: async (ctx) => {
    await ctx.doc.fonts.ready;
    await ctx.settle();
    const target = ctx.doc.getElementById('target');
    const ref = ctx.doc.getElementById('ref');
    if (!target || !ref) throw new Error('missing text nodes');
    const targetHeight = target.getBoundingClientRect().height;
    const refHeight = ref.getBoundingClientRect().height;
    return {
      smallerThanRef: targetHeight < refHeight,
    };
  },
  expect: {
    'calibrated-size-adjust-reduces-initial-line-height': {
      treatment: { smallerThanRef: true },
      control: { smallerThanRef: false },
    },
  },
  viewport: { width: 640, height: 480 },
});
