import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'disclosure-aria-expanded-hidden-sync',
  title: 'Disclosure Trigger aria-expanded and hidden Synchronization',
  question: 'Does toggling a headless disclosure trigger synchronize aria-expanded with the target panel hidden state across click interactions?',
  kind: 'fixture',
  fixture: {
    html: `<button id="trigger" aria-controls="panel" aria-expanded="false">Toggle Panel</button>\n<div id="panel" hidden>Panel Content</div>`,
    css: `#panel[hidden] { display: none; }`,
    js: `const trigger = document.getElementById('trigger');\nconst panel = document.getElementById('panel');\nwindow.__performClicks = (count) => {\n  for (let i = 0; i < count; i++) {\n    trigger.click();\n  }\n};`
  },
  params: {
    clicks: {
      kind: 'range',
      label: 'Number of Clicks',
      min: 1,
      max: 5,
      step: 1,
      default: 1
    }
  },
  variants: {
    treatment: {
      label: 'Synchronized disclosure handler',
      js: `trigger.addEventListener('click', () => {\n  const isExpanded = trigger.getAttribute('aria-expanded') === 'true';\n  trigger.setAttribute('aria-expanded', String(!isExpanded));\n  panel.hidden = isExpanded;\n});`
    },
    control: {
      label: 'Unsynchronized trigger (no-op handler)',
      js: `trigger.addEventListener('click', () => {\n  /* no attribute updates */\n});`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'panel.hidden = isExpanded;'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const clicks = typeof ctx.params.clicks === 'number' ? ctx.params.clicks : 1;
    const win = ctx.win as unknown as { __performClicks: (count: number) => void };
    win.__performClicks(clicks);
    await ctx.settle();
    const trigger = ctx.doc.getElementById('trigger');
    const panel = ctx.doc.getElementById('panel');
    if (!trigger || !panel) throw new Error('Elements missing');
    return {
      ariaExpanded: trigger.getAttribute('aria-expanded'),
      panelHidden: panel.hidden
    };
  },
  expect: {
    'single-click-opened': {
      params: { clicks: 1 },
      treatment: { ariaExpanded: 'true', panelHidden: false },
      control: { ariaExpanded: 'false', panelHidden: true }
    },
    'double-click-closed': {
      params: { clicks: 2 },
      treatment: { ariaExpanded: 'false', panelHidden: true },
      control: { ariaExpanded: 'false', panelHidden: true }
    }
  },
  viewport: { width: 640, height: 360 }
});
