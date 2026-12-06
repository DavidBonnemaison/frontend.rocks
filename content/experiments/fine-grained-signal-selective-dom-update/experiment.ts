import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fine-grained-signal-selective-dom-update',
  title: 'Signal-bound Text node vs innerHTML subtree replacement',
  question:
    'Does updating a signal-bound Text node mutate only that Text node while preserving sibling nodes, unlike replacing innerHTML?',
  kind: 'fixture',
  fixture: {
    html: '<ul id="list"></ul>',
    js: `
const list = document.getElementById('list');

window.__run = (nodeCount) => {
  list.textContent = '';
  for (let i = 0; i < nodeCount; i++) {
    const li = document.createElement('li');
    li.appendChild(document.createTextNode(i === 0 ? 'count-0' : 'item-' + i));
    list.appendChild(li);
  }

  const firstLi = list.children[0];
  const firstText = firstLi.firstChild;
  const siblingLi = list.children[1];

  const mo = new MutationObserver(() => {});
  mo.observe(list, { subtree: true, childList: true, characterData: true });
  mo.takeRecords();

  /*@variant*/

  const records = mo.takeRecords();
  mo.disconnect();

  return {
    hasChildListMutation: records.some((r) => r.type === 'childList'),
    characterDataCount: records.filter((r) => r.type === 'characterData').length,
    firstLiPreserved: list.children[0] === firstLi,
    firstTextPreserved: list.children[0].firstChild === firstText,
    siblingPreserved: list.children[1] === siblingLi,
    updatedText: list.children[0].firstChild.data,
    nodeCount,
  };
};`,
  },
  params: {
    nodeCount: {
      kind: 'range',
      label: 'Sibling Item Count',
      min: 4,
      max: 16,
      step: 4,
      default: 8,
    },
  },
  variants: {
    treatment: {
      label: 'Signal updates bound Text.data directly',
      js: `
let active = null;
function createSignal(initial) {
  let value = initial;
  const subs = new Set();
  return {
    get() {
      if (active) subs.add(active);
      return value;
    },
    set(next) {
      value = next;
      for (const fn of [...subs]) fn();
    },
  };
}
const count = createSignal(0);
const effect = () => {
  active = effect;
  firstText.data = 'count-' + count.get();
  active = null;
};
effect();
mo.takeRecords();
count.set(1);`,
    },
    control: {
      label: 'Subtree innerHTML replacement on update',
      js: `
let html = '';
for (let i = 0; i < nodeCount; i++) {
  html += '<li>' + (i === 0 ? 'count-1' : 'item-' + i) + '</li>';
}
list.innerHTML = html;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'for (const fn of [...subs]) fn();',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const nodeCount = typeof ctx.params.nodeCount === 'number' ? ctx.params.nodeCount : 8;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          hasChildListMutation: boolean;
          characterDataCount: number;
          firstLiPreserved: boolean;
          firstTextPreserved: boolean;
          siblingPreserved: boolean;
          updatedText: string;
          nodeCount: number;
        };
      }
    ).__run;
    return runner(nodeCount);
  },
  expect: {
    'selective-text-update-8': {
      params: { nodeCount: 8 },
      treatment: {
        hasChildListMutation: false,
        characterDataCount: 1,
        firstLiPreserved: true,
        firstTextPreserved: true,
        siblingPreserved: true,
        updatedText: 'count-1',
        nodeCount: 8,
      },
      control: {
        hasChildListMutation: true,
        characterDataCount: 0,
        firstLiPreserved: false,
        firstTextPreserved: false,
        siblingPreserved: false,
        updatedText: 'count-1',
        nodeCount: 8,
      },
    },
    'selective-text-update-12': {
      params: { nodeCount: 12 },
      treatment: {
        hasChildListMutation: false,
        characterDataCount: 1,
        firstLiPreserved: true,
        firstTextPreserved: true,
        siblingPreserved: true,
        updatedText: 'count-1',
        nodeCount: 12,
      },
      control: {
        hasChildListMutation: true,
        characterDataCount: 0,
        firstLiPreserved: false,
        firstTextPreserved: false,
        siblingPreserved: false,
        updatedText: 'count-1',
        nodeCount: 12,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
