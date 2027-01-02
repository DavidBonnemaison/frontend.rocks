import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'statechart-compound-exit-order',
  title: 'Compound state exit order',
  question: 'Does transitioning out of a compound state execute child exit actions before parent exit actions?',
  kind: 'fixture',
  fixture: {
    html: '<div id="log"></div>',
    js: `
const log = [];
window.__log = log;

function exitChild() {
  log.push('child:exit');
}

function exitParent() {
  log.push('parent:exit');
}

window.__transition = () => {
  /*@variant*/
};
`
  },
  variants: {
    treatment: {
      label: 'Standard hierarchical exit (child exits first, then parent)',
      js: `
// Standard SCXML / UML statechart semantics: inner states exit before outer states
exitChild();
exitParent();
`
    },
    control: {
      label: 'Reverse hierarchical exit (parent exits first, then child)',
      js: `
// Inverted exit order
exitParent();
exitChild();
`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'exitChild();'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const win = ctx.win as unknown as { __transition: () => void; __log: string[] };
    win.__transition();
    return {
      exitOrder: win.__log
    };
  },
  expect: {
    'child-exits-before-parent': {
      treatment: {
        exitOrder: ['child:exit', 'parent:exit']
      },
      control: {
        exitOrder: ['parent:exit', 'child:exit']
      }
    }
  },
  viewport: { width: 640, height: 320 }
});
