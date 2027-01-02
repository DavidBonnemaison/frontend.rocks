import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'ssr-template-out-of-order-swap',
  title: 'Template cloneNode swaps placeholder without reparsing siblings',
  question:
    'Does cloning template.content replace a placeholder in place while leaving sibling nodes intact?',
  kind: 'fixture',
  fixture: {
    html: '<main id="app"><div id="sibling">Static shell</div><div id="slot">Loading...</div><template id="B1"><section id="resolved">Deferred panel</section></template></main>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = () => {
  const siblingBefore = document.getElementById('sibling');
  const slotBefore = document.getElementById('slot');
  const tpl = document.getElementById('B1');

  const inertBeforeSwap =
    document.getElementById('resolved') === null &&
    tpl.content instanceof DocumentFragment;

  if (window.__swapTemplate) {
    slotBefore.replaceWith(tpl.content.cloneNode(true));
  }

  const siblingAfter = document.getElementById('sibling');
  const slotAfter = document.getElementById('slot');
  const resolvedAfter = document.getElementById('resolved');

  return {
    inertBeforeSwap,
    placeholderReplaced: slotAfter === null,
    resolvedRendered: resolvedAfter !== null,
    outputText: resolvedAfter ? resolvedAfter.textContent : slotAfter.textContent,
    siblingPreserved: siblingAfter === siblingBefore,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Swap placeholder using template.content.cloneNode(true)',
      js: 'window.__swapTemplate = true;',
    },
    control: {
      label: 'Leave placeholder unswapped with fallback text',
      js: 'window.__swapTemplate = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__swapTemplate = true;',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __run: () => {
          inertBeforeSwap: boolean;
          placeholderReplaced: boolean;
          resolvedRendered: boolean;
          outputText: string;
          siblingPreserved: boolean;
        };
      }
    ).__run;
    return runner();
  },
  expect: {
    'swap-replaces-placeholder': {
      treatment: {
        inertBeforeSwap: true,
        placeholderReplaced: true,
        resolvedRendered: true,
        outputText: 'Deferred panel',
        siblingPreserved: true,
      },
      control: {
        inertBeforeSwap: true,
        placeholderReplaced: false,
        resolvedRendered: false,
        outputText: 'Loading...',
        siblingPreserved: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
