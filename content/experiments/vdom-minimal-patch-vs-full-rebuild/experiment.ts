import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'vdom-minimal-patch-vs-full-rebuild',
  title: 'Minimal textContent patch avoids childList node recreation',
  question:
    'Does patching one node textContent avoid childList mutations while innerHTML rebuilds all 10 nodes?',
  kind: 'fixture',
  fixture: {
    html: '<ul id="items"></ul>',
    css: 'body { margin: 0; font-family: sans-serif; } #items { list-style: none; padding: 0; margin: 0; }',
    js: `
window.__run = async () => {
  const list = document.getElementById('items');
  list.textContent = '';

  const count = 10;
  for (let i = 0; i < count; i++) {
    const li = document.createElement('li');
    li.textContent = 'Item ' + i;
    list.appendChild(li);
  }

  const nodesBefore = Array.from(list.children);
  const records = [];
  const observer = new MutationObserver((listRecords) => {
    for (const r of listRecords) {
      records.push(r);
    }
  });
  observer.observe(list, { childList: true });

  if (window.__patchMinimal) {
    list.children[1].textContent = 'Item 1 (edited)';
  } else {
    let html = '';
    for (let i = 0; i < count; i++) {
      const text = i === 1 ? 'Item 1 (edited)' : 'Item ' + i;
      html += '<li>' + text + '</li>';
    }
    list.innerHTML = html;
  }

  await new Promise((resolve) => setTimeout(resolve, 0));
  observer.disconnect();

  let removedNodesTotal = 0;
  let addedNodesTotal = 0;
  for (const r of records) {
    removedNodesTotal += r.removedNodes.length;
    addedNodesTotal += r.addedNodes.length;
  }

  let preservedNodeCount = 0;
  for (let i = 0; i < count; i++) {
    if (list.children[i] === nodesBefore[i]) {
      preservedNodeCount += 1;
    }
  }

  return {
    listChildListMutations: records.length,
    removedNodesTotal,
    addedNodesTotal,
    preservedNodeCount,
    updatedItemText: list.children[1] ? list.children[1].textContent : '',
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Patch textContent on the single changed list item',
      js: 'window.__patchMinimal = true;',
    },
    control: {
      label: 'Rebuild the entire list via innerHTML assignment',
      js: 'window.__patchMinimal = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__patchMinimal = true;',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __run: () => Promise<{
          listChildListMutations: number;
          removedNodesTotal: number;
          addedNodesTotal: number;
          preservedNodeCount: number;
          updatedItemText: string;
        }>;
      }
    ).__run;
    return await runner();
  },
  expect: {
    'patch-one-of-ten': {
      treatment: {
        listChildListMutations: 0,
        removedNodesTotal: 0,
        addedNodesTotal: 0,
        preservedNodeCount: 10,
        updatedItemText: 'Item 1 (edited)',
      },
      control: {
        listChildListMutations: 1,
        removedNodesTotal: 10,
        addedNodesTotal: 10,
        preservedNodeCount: 0,
        updatedItemText: 'Item 1 (edited)',
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
