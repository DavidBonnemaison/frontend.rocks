import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'nested-lexical-call-stack-lifo',
  title: 'Call Stack LIFO Execution and Lexical Scope Restoration',
  question: 'Do nested function invocations push and pop frames in strict LIFO order while restoring outer lexical bindings?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    css: '#output { font-family: monospace; white-space: pre; }',
    js: `
window.__runExperiment = () => {
  const depth = window.__params && window.__params.depth ? Number(window.__params.depth) : 3;
  const events = [];
  /*@variant*/
  return events;
};
`
  },
  params: {
    depth: {
      kind: 'range',
      label: 'Nesting Depth',
      min: 2,
      max: 3,
      step: 1,
      default: 3
    }
  },
  variants: {
    treatment: {
      label: 'Lexical block scoping (const/let with LIFO nesting)',
      js: `
function foo() {
  const x = 'foo-outer';
  events.push('enter:foo:' + x);
  function bar() {
    const x = 'bar-inner';
    events.push('enter:bar:' + x);
    if (depth >= 3) {
      function baz() {
        const x = 'baz-innermost';
        events.push('enter:baz:' + x);
        events.push('exit:baz:' + x);
      }
      baz();
    }
    events.push('exit:bar:' + x);
  }
  bar();
  events.push('exit:foo:' + x);
}
foo();
`
    },
    control: {
      label: 'Mutating shared outer scope variable',
      js: `
let x;
function foo() {
  x = 'foo-outer';
  events.push('enter:foo:' + x);
  function bar() {
    x = 'bar-inner';
    events.push('enter:bar:' + x);
    if (depth >= 3) {
      function baz() {
        x = 'baz-innermost';
        events.push('enter:baz:' + x);
        events.push('exit:baz:' + x);
      }
      baz();
    }
    events.push('exit:bar:' + x);
  }
  bar();
  events.push('exit:foo:' + x);
}
foo();
`
    }
  },
  mutation: {
    variant: 'treatment',
    remove: 'const x = \'bar-inner\';'
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __runExperiment: () => string[] }).__runExperiment;
    const events = run();
    return { events };
  },
  expect: {
    'deep-lifo-scope-restoration': {
      params: { depth: 3 },
      treatment: {
        events: [
          'enter:foo:foo-outer',
          'enter:bar:bar-inner',
          'enter:baz:baz-innermost',
          'exit:baz:baz-innermost',
          'exit:bar:bar-inner',
          'exit:foo:foo-outer'
        ]
      },
      control: {
        events: [
          'enter:foo:foo-outer',
          'enter:bar:bar-inner',
          'enter:baz:baz-innermost',
          'exit:baz:baz-innermost',
          'exit:bar:baz-innermost',
          'exit:foo:baz-innermost'
        ]
      }
    },
    'shallow-lifo-scope-restoration': {
      params: { depth: 2 },
      treatment: {
        events: [
          'enter:foo:foo-outer',
          'enter:bar:bar-inner',
          'exit:bar:bar-inner',
          'exit:foo:foo-outer'
        ]
      },
      control: {
        events: [
          'enter:foo:foo-outer',
          'enter:bar:bar-inner',
          'exit:bar:bar-inner',
          'exit:foo:bar-inner'
        ]
      }
    }
  }
});
