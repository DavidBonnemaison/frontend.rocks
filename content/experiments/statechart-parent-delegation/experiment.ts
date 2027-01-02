import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'statechart-parent-delegation',
  title: 'Hierarchical Event Delegation to Parent Compound State',
  question: 'Does an unhandled event in a child state delegate execution to the parent compound state handler?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
window.__runStatechart = (delegateToParent) => {
  const chart = {
    initial: 'active',
    states: {
      inactive: {},
      active: {
        initial: 'idle',
        on: delegateToParent ? { CANCEL: 'inactive' } : {},
        states: {
          idle: {
            on: { PING: 'idle' }
          }
        }
      }
    }
  };

  let currentPath = ['active', 'idle'];
  const log = [];

  function send(event) {
    const [parent, child] = currentPath;
    log.push({ event, from: [...currentPath] });

    const childDef = chart.states[parent]?.states?.[child];
    if (childDef?.on?.[event]) {
      const nextChild = childDef.on[event];
      currentPath = [parent, nextChild];
      log.push({ handledBy: 'child', next: [...currentPath] });
      return;
    }

    const parentDef = chart.states[parent];
    if (parentDef?.on?.[event]) {
      const nextParent = parentDef.on[event];
      currentPath = [nextParent];
      log.push({ handledBy: 'parent', next: [...currentPath] });
      return;
    }

    log.push({ handledBy: null, next: [...currentPath] });
  }

  send('CANCEL');
  return { path: currentPath, log };
};
`
  },
  variants: {
    treatment: {
      label: 'Parent compound state handles CANCEL',
      js: `window.__result = window.__runStatechart(true);`
    },
    control: {
      label: 'Parent does not handle CANCEL',
      js: `window.__result = window.__runStatechart(false);`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__result = window.__runStatechart(true);'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result: { path: string[]; log: Array<{ handledBy: string | null; next: string[] }> } }).__result;
    return {
      finalPath: res.path,
      handledBy: res.log[1] ? res.log[1].handledBy : null
    };
  },
  expect: {
    'delegates-to-parent-compound-state': {
      treatment: {
        finalPath: ['inactive'],
        handledBy: 'parent'
      },
      control: {
        finalPath: ['active', 'idle'],
        handledBy: null
      }
    }
  },
  viewport: { width: 480, height: 320 }
});
