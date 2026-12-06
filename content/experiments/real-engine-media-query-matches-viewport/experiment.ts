import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'real-engine-media-query-matches-viewport',
  title: 'matchMedia and @media evaluate against the real 800x600 viewport',
  question:
    'Does window.matchMedia evaluate (min-width: 600px) as true and (max-width: 500px) as false against an 800x600 viewport?',
  kind: 'fixture',
  fixture: {
    html: `<div id="probe"></div>`,
    css: `
body { margin: 0; }
#probe { width: 120px; height: 24px; }`,
  },
  variants: {
    treatment: {
      label: '@media (min-width: 600px) widens probe to 640px',
      css: `@media (min-width: 600px) { #probe { width: 640px; } }`,
    },
    control: {
      label: 'No @media rule; matchMedia still checks 800x600 viewport',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: '@media (min-width: 600px) { #probe { width: 640px; } }',
  },
  observe: (ctx) => {
    const probe = ctx.doc.getElementById('probe');
    if (!probe) throw new Error('missing #probe');
    return {
      min600Matches: ctx.win.matchMedia('(min-width: 600px)').matches,
      max500Matches: ctx.win.matchMedia('(max-width: 500px)').matches,
      probeWidth: Math.round(probe.getBoundingClientRect().width),
    };
  },
  expect: {
    'viewport-800x600': {
      treatment: {
        min600Matches: true,
        max500Matches: false,
        probeWidth: 640,
      },
      control: {
        min600Matches: true,
        max500Matches: false,
        probeWidth: 120,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
