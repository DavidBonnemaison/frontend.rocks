import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'popover-auto-dismisses-sibling-vs-manual',
  title: 'Opening a sibling popover="auto" dismisses earlier auto popovers unlike manual',
  question:
    'When opening 2 or 3 sibling popovers via showPopover(), does popover="auto" keep only the last popover open while popover="manual" leaves all opened popovers matching :popover-open?',
  kind: 'fixture',
  fixture: {
    html: `<div id="p1" class="pop" popover="manual">One</div><div id="p2" class="pop" popover="manual">Two</div><div id="p3" class="pop" popover="manual">Three</div>`,
    css: `
body { margin: 0; font-family: sans-serif; }
.pop { position: fixed; inset: 16px auto auto 16px; margin: 0; padding: 8px 12px; background: #bfdbfe; border: 1px solid #1d4ed8; }
#p2 { left: 100px; }
#p3 { left: 184px; }`,
  },
  params: {
    count: {
      kind: 'range',
      label: 'Popovers opened sequentially',
      min: 2,
      max: 3,
      step: 1,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Popovers use popover="auto"',
      js: `document.querySelectorAll('.pop').forEach((el) => { el.setAttribute('popover', 'auto'); });`,
    },
    control: {
      label: 'Popovers use popover="manual"',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `el.setAttribute('popover', 'auto');`,
  },
  observe: async (ctx) => {
    const count = typeof ctx.params.count === 'number' ? ctx.params.count : 2;
    const ids = ['p1', 'p2', 'p3'].slice(0, count);
    for (const id of ids) {
      const el = ctx.doc.getElementById(id) as HTMLElement | null;
      if (!el) throw new Error('missing popover element');
      el.showPopover();
    }
    await ctx.settle();
    const openIds = ids.filter((id) => {
      const el = ctx.doc.getElementById(id);
      return Boolean(el && el.matches(':popover-open'));
    });
    return {
      count,
      openIds,
      openCount: openIds.length,
      firstRemainedOpen: openIds.includes('p1'),
    };
  },
  expect: {
    'two-auto-vs-manual': {
      params: { count: 2 },
      treatment: {
        count: 2,
        openIds: ['p2'],
        openCount: 1,
        firstRemainedOpen: false,
      },
      control: {
        count: 2,
        openIds: ['p1', 'p2'],
        openCount: 2,
        firstRemainedOpen: true,
      },
    },
    'three-auto-vs-manual': {
      params: { count: 3 },
      treatment: {
        count: 3,
        openIds: ['p3'],
        openCount: 1,
        firstRemainedOpen: false,
      },
      control: {
        count: 3,
        openIds: ['p1', 'p2', 'p3'],
        openCount: 3,
        firstRemainedOpen: true,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
