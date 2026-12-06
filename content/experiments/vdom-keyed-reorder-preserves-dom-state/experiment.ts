import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'vdom-keyed-reorder-preserves-dom-state',
  title: 'Keyed reconciliation preserves input state on list prepend',
  question:
    'Does keyed reconciliation preserve DOM input state on prepend while index reuse shifts it?',
  kind: 'fixture',
  fixture: {
    html: '<ul id="list"></ul>',
    css: 'body { margin: 0; font-family: sans-serif; } #list { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }',
    js: `
window.__run = (itemCount) => {
  const list = document.getElementById('list');
  list.textContent = '';

  const initialItems = [];
  for (let i = 1; i <= itemCount; i++) {
    initialItems.push({ id: 'item-' + i, label: 'Row ' + i });
  }

  function createRow(item) {
    const li = document.createElement('li');
    li.setAttribute('data-key', item.id);
    const span = document.createElement('span');
    span.className = 'lbl';
    span.textContent = item.label;
    const input = document.createElement('input');
    input.type = 'text';
    li.appendChild(span);
    li.appendChild(input);
    return li;
  }

  for (const item of initialItems) {
    list.appendChild(createRow(item));
  }

  const trackedInputBefore = list.children[0].querySelector('input');
  trackedInputBefore.value = 'draft-for-1';

  const nextItems = [{ id: 'item-0', label: 'Row 0' }, ...initialItems];

  if (window.__useKeyedReconcile) {
    const byKey = new Map();
    for (const child of Array.from(list.children)) {
      byKey.set(child.getAttribute('data-key'), child);
    }
    let cursor = list.firstChild;
    for (const item of nextItems) {
      let row = byKey.get(item.id);
      if (!row) {
        row = createRow(item);
      } else {
        row.querySelector('.lbl').textContent = item.label;
      }
      if (row !== cursor) {
        list.insertBefore(row, cursor);
      } else {
        cursor = cursor.nextSibling;
      }
    }
  } else {
    const existing = Array.from(list.children);
    for (let i = 0; i < nextItems.length; i++) {
      const item = nextItems[i];
      if (i < existing.length) {
        const row = existing[i];
        row.setAttribute('data-key', item.id);
        row.querySelector('.lbl').textContent = item.label;
      } else {
        list.appendChild(createRow(item));
      }
    }
  }

  const firstRow = list.children[0];
  const item1Row = list.querySelector('[data-key="item-1"]');
  const item1Input = item1Row ? item1Row.querySelector('input') : null;
  const firstInput = firstRow ? firstRow.querySelector('input') : null;

  return {
    totalRows: list.children.length,
    firstRowKey: firstRow ? firstRow.getAttribute('data-key') : '',
    inputValueOnItem1: item1Input ? item1Input.value : '',
    inputValueOnFirstRow: firstInput ? firstInput.value : '',
    item1SameInputNode: item1Input === trackedInputBefore,
  };
};
`,
  },
  params: {
    itemCount: {
      kind: 'range',
      label: 'Initial Item Count',
      min: 3,
      max: 5,
      step: 2,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Reconcile list items by stable item.id key',
      js: 'window.__useKeyedReconcile = true;',
    },
    control: {
      label: 'Reconcile list items by array index',
      js: 'window.__useKeyedReconcile = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useKeyedReconcile = true;',
  },
  observe: async (ctx) => {
    const itemCount = typeof ctx.params.itemCount === 'number' ? ctx.params.itemCount : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          totalRows: number;
          firstRowKey: string;
          inputValueOnItem1: string;
          inputValueOnFirstRow: string;
          item1SameInputNode: boolean;
        };
      }
    ).__run;
    return runner(itemCount);
  },
  expect: {
    'three-items': {
      params: { itemCount: 3 },
      treatment: {
        totalRows: 4,
        firstRowKey: 'item-0',
        inputValueOnItem1: 'draft-for-1',
        inputValueOnFirstRow: '',
        item1SameInputNode: true,
      },
      control: {
        totalRows: 4,
        firstRowKey: 'item-0',
        inputValueOnItem1: '',
        inputValueOnFirstRow: 'draft-for-1',
        item1SameInputNode: false,
      },
    },
    'five-items': {
      params: { itemCount: 5 },
      treatment: {
        totalRows: 6,
        firstRowKey: 'item-0',
        inputValueOnItem1: 'draft-for-1',
        inputValueOnFirstRow: '',
        item1SameInputNode: true,
      },
      control: {
        totalRows: 6,
        firstRowKey: 'item-0',
        inputValueOnItem1: '',
        inputValueOnFirstRow: 'draft-for-1',
        item1SameInputNode: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
