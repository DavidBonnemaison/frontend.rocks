import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'tabindex-sequential-navigation',
  title: 'Tab navigation through tabindex="0" items',
  question: 'Does setting tabindex="0" on all items ensure sequential navigation through every child item?',
  kind: 'fixture',
  fixture: {
    html: `<input id="start" type="text" autofocus value="start" />\n<div id="toolbar" role="toolbar">\n  <!--@variant-->\n</div>\n<input id="end" type="text" value="end" />`,
    css: `
      #toolbar { display: flex; gap: 8px; margin: 8px 0; }
      .item { padding: 4px 8px; }
    `,
  },
  variants: {
    treatment: {
      label: 'Every child item has tabindex="0"',
      html: `<button id="item-1" class="item" tabindex="0">First</button>\n<button id="item-2" class="item" tabindex="0">Second</button>\n<button id="item-3" class="item" tabindex="0">Third</button>`,
    },
    control: {
      label: 'Children have tabindex="-1" (skipping individual focus in tab ring)',
      html: `<button id="item-1" class="item" tabindex="-1">First</button>\n<button id="item-2" class="item" tabindex="-1">Second</button>\n<button id="item-3" class="item" tabindex="-1">Third</button>`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'First</button>\n<button id="item-2" class="item" tabindex="0">',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const start = ctx.doc.getElementById('start');
    const end = ctx.doc.getElementById('end');
    if (!start || !end) throw new Error('Missing input boundary elements');

    const focusedSequence: string[] = [];
    const elements = Array.from(ctx.doc.querySelectorAll<HTMLElement>('input, button')).filter(
      (el) => el.tabIndex >= 0
    );

    elements.sort((a, b) => {
      if (a.tabIndex === b.tabIndex) return 0;
      if (a.tabIndex === 0) return 1;
      if (b.tabIndex === 0) return -1;
      return a.tabIndex - b.tabIndex;
    });

    for (const el of elements) {
      el.focus();
      const active = ctx.doc.activeElement;
      if (active && active.id) {
        focusedSequence.push(active.id);
      }
    }

    return {
      sequence: focusedSequence,
    };
  },
  expect: {
    'visits-every-child': {
      treatment: {
        sequence: ['start', 'item-1', 'item-2', 'item-3', 'end'],
      },
      control: {
        sequence: ['start', 'end'],
      },
    },
  },
  viewport: { width: 640, height: 360 },
});
