import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'retainer-detached-node-still-reachable',
  title: 'Detached DOM subtree stays reachable while JS reference persists',
  question:
    'Does node.remove() set isConnected to false while a retained JS reference keeps the detached subtree reachable?',
  kind: 'fixture',
  fixture: {
    html: '<div id="host"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (childCount) => {
  const host = document.getElementById('host');
  host.textContent = '';

  let node = document.createElement('section');
  node.id = 'detached-root';
  for (let i = 0; i < childCount; i++) {
    const item = document.createElement('span');
    item.className = 'child-item';
    item.textContent = 'item-' + i;
    node.appendChild(item);
  }
  host.appendChild(node);

  const connectedBeforeRemove = node.isConnected;
  node.remove();
  const connectedAfterRemove = node.isConnected;
  const hostChildrenAfterRemove = host.children.length;

  if (!window.__keepRef) {
    node = null;
  }

  return {
    connectedBeforeRemove,
    connectedAfterRemove,
    hostChildrenAfterRemove,
    retainedChildrenCount: node ? node.children.length : 0,
    retainedQueryCount: node ? node.querySelectorAll('.child-item').length : 0,
    referenceAlive: node !== null,
  };
};
`,
  },
  params: {
    childCount: {
      kind: 'range',
      label: 'Child Elements',
      min: 3,
      max: 9,
      step: 3,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Retain JS reference to removed node',
      js: 'window.__keepRef = true;',
    },
    control: {
      label: 'Clear JS reference after node.remove()',
      js: 'window.__keepRef = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__keepRef = true;',
  },
  observe: (ctx) => {
    const childCount = typeof ctx.params.childCount === 'number' ? ctx.params.childCount : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          connectedBeforeRemove: boolean;
          connectedAfterRemove: boolean;
          hostChildrenAfterRemove: number;
          retainedChildrenCount: number;
          retainedQueryCount: number;
          referenceAlive: boolean;
        };
      }
    ).__run;
    return runner(childCount);
  },
  expect: {
    'detached-3-children': {
      params: { childCount: 3 },
      treatment: {
        connectedBeforeRemove: true,
        connectedAfterRemove: false,
        hostChildrenAfterRemove: 0,
        retainedChildrenCount: 3,
        retainedQueryCount: 3,
        referenceAlive: true,
      },
      control: {
        connectedBeforeRemove: true,
        connectedAfterRemove: false,
        hostChildrenAfterRemove: 0,
        retainedChildrenCount: 0,
        retainedQueryCount: 0,
        referenceAlive: false,
      },
    },
    'detached-6-children': {
      params: { childCount: 6 },
      treatment: {
        connectedBeforeRemove: true,
        connectedAfterRemove: false,
        hostChildrenAfterRemove: 0,
        retainedChildrenCount: 6,
        retainedQueryCount: 6,
        referenceAlive: true,
      },
      control: {
        connectedBeforeRemove: true,
        connectedAfterRemove: false,
        hostChildrenAfterRemove: 0,
        retainedChildrenCount: 0,
        retainedQueryCount: 0,
        referenceAlive: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
