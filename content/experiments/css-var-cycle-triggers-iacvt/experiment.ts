import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'css-var-cycle-triggers-iacvt',
  title: 'Cyclic custom property references resolve to guaranteed-invalid',
  question:
    'When --a and --b reference each other cyclically, do both resolve to guaranteed-invalid and trigger fallback or IACVT?',
  kind: 'fixture',
  fixture: {
    html: `<div id="with-fallback">Fallback</div>
<div id="no-fallback">No Fallback</div>`,
    css: `
body { margin: 0; }
#with-fallback, #no-fallback {
  box-sizing: border-box;
  padding-left: 12px;
  padding-left: var(--a);
}
#with-fallback {
  padding-left: var(--a, 24px);
}`,
  },
  variants: {
    treatment: {
      label: 'Mutually cyclic --a and --b resolve to guaranteed-invalid',
      css: `:root {
  --b: 40px;
  --a: var(--b);
  --b: var(--a);
}`,
    },
    control: {
      label: 'Acyclic --b provides 40px to --a',
      css: `:root {
  --b: 40px;
  --a: var(--b);
}`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '--b: var(--a);',
  },
  observe: (ctx) => {
    const withFb = ctx.doc.getElementById('with-fallback');
    const noFb = ctx.doc.getElementById('no-fallback');
    if (!withFb || !noFb) throw new Error('missing cycle elements');
    const withFallbackPadding = Math.round(
      parseFloat(ctx.win.getComputedStyle(withFb).paddingLeft)
    );
    const noFallbackPadding = Math.round(parseFloat(ctx.win.getComputedStyle(noFb).paddingLeft));
    return {
      withFallbackPadding,
      noFallbackPadding,
      cycleTriggeredGuaranteedInvalid: withFallbackPadding === 24 && noFallbackPadding === 0,
    };
  },
  expect: {
    'cyclic-var-triggers-iacvt': {
      treatment: {
        withFallbackPadding: 24,
        noFallbackPadding: 0,
        cycleTriggeredGuaranteedInvalid: true,
      },
      control: {
        withFallbackPadding: 40,
        noFallbackPadding: 40,
        cycleTriggeredGuaranteedInvalid: false,
      },
    },
  },
  viewport: { width: 800, height: 240 },
});
