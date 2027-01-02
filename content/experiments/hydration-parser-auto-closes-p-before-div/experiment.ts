import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'hydration-parser-auto-closes-p-before-div',
  title: 'HTML parser auto-closes <p> before block child, breaking tree shape',
  question:
    'Does parsing <p> with a nested block element auto-close <p> so the child becomes a sibling?',
  kind: 'fixture',
  fixture: {
    html: '<div id="host"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (innerTag) => {
  const host = document.getElementById('host');
  if (window.__useInvalidParagraphNesting) {
    host.innerHTML = '<p id="outer"><' + innerTag + ' id="inner">Hi</' + innerTag + '></p>';
  } else {
    host.innerHTML = '<div id="outer"><span id="inner">Hi</span></div>';
  }
  const outer = document.getElementById('outer');
  const inner = document.getElementById('inner');
  return {
    outerTag: outer ? outer.tagName : null,
    outerChildCount: outer ? outer.children.length : -1,
    innerTagName: inner ? inner.tagName : null,
    innerParentTag: inner && inner.parentElement ? inner.parentElement.tagName : null,
    innerIsSiblingOfOuter: Boolean(outer && inner && outer.nextElementSibling === inner),
    hostChildCount: host.children.length,
  };
};
`,
  },
  params: {
    innerTag: {
      kind: 'select',
      label: 'Nested Block Tag',
      options: ['div', 'section'],
      default: 'div',
    },
  },
  variants: {
    treatment: {
      label: 'Invalid <p> wrapping a block element',
      js: 'window.__useInvalidParagraphNesting = true;',
    },
    control: {
      label: 'Valid <div> wrapping an inline <span>',
      js: 'window.__useInvalidParagraphNesting = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useInvalidParagraphNesting = true;',
  },
  observe: async (ctx) => {
    const innerTag = typeof ctx.params.innerTag === 'string' ? ctx.params.innerTag : 'div';
    const runner = (
      ctx.win as unknown as {
        __run: (tag: string) => {
          outerTag: string | null;
          outerChildCount: number;
          innerTagName: string | null;
          innerParentTag: string | null;
          innerIsSiblingOfOuter: boolean;
          hostChildCount: number;
        };
      }
    ).__run;
    return runner(innerTag);
  },
  expect: {
    'nested-div': {
      params: { innerTag: 'div' },
      treatment: {
        outerTag: 'P',
        outerChildCount: 0,
        innerTagName: 'DIV',
        innerParentTag: 'DIV',
        innerIsSiblingOfOuter: true,
        hostChildCount: 3,
      },
      control: {
        outerTag: 'DIV',
        outerChildCount: 1,
        innerTagName: 'SPAN',
        innerParentTag: 'DIV',
        innerIsSiblingOfOuter: false,
        hostChildCount: 1,
      },
    },
    'nested-section': {
      params: { innerTag: 'section' },
      treatment: {
        outerTag: 'P',
        outerChildCount: 0,
        innerTagName: 'SECTION',
        innerParentTag: 'DIV',
        innerIsSiblingOfOuter: true,
        hostChildCount: 3,
      },
      control: {
        outerTag: 'DIV',
        outerChildCount: 1,
        innerTagName: 'SPAN',
        innerParentTag: 'DIV',
        innerIsSiblingOfOuter: false,
        hostChildCount: 1,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
