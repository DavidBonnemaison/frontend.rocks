import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'dom-xss-textcontent-vs-innerhtml-sink',
  title: 'textContent preserves literal markup while innerHTML parses live elements',
  question:
    'Does assigning HTML payloads to textContent produce zero child elements while innerHTML creates live elements with handler attributes?',
  kind: 'fixture',
  fixture: {
    html: '<div id="sink"></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #sink { padding: 8px; border: 1px solid #cbd5e1; }',
    js: `
window.__run = (payloadKind) => {
  const payloads = {
    'img-onerror': '<img data-x="1" onerror="void 0">',
    'svg-onload': '<svg onload="void 0"></svg>',
  };
  const payload = payloads[payloadKind] || payloads['img-onerror'];
  const sink = document.getElementById('sink');
  sink.textContent = '';

  if (window.__useTextContent) {
    sink.textContent = payload;
  } else {
    sink.innerHTML = payload;
  }

  const firstChild = sink.firstElementChild;
  const handlerAttr = payloadKind === 'svg-onload' ? 'onload' : 'onerror';
  return {
    payloadKind,
    childElementCount: sink.children.length,
    hasFirstElementChild: firstChild !== null,
    firstChildTag: firstChild ? firstChild.tagName.toLowerCase() : null,
    hasHandlerAttribute: firstChild ? firstChild.hasAttribute(handlerAttr) : false,
    textPreservedVerbatim: sink.textContent === payload,
  };
};
`,
  },
  params: {
    payloadKind: {
      kind: 'select',
      label: 'Payload',
      options: ['img-onerror', 'svg-onload'],
      default: 'img-onerror',
    },
  },
  variants: {
    treatment: {
      label: 'Assign untrusted payload to element.textContent',
      js: 'window.__useTextContent = true;',
    },
    control: {
      label: 'Assign untrusted payload to element.innerHTML',
      js: 'window.__useTextContent = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useTextContent = true;',
  },
  observe: async (ctx) => {
    const payloadKind =
      typeof ctx.params.payloadKind === 'string' ? ctx.params.payloadKind : 'img-onerror';
    const runner = (
      ctx.win as unknown as {
        __run: (k: string) => {
          payloadKind: string;
          childElementCount: number;
          hasFirstElementChild: boolean;
          firstChildTag: string | null;
          hasHandlerAttribute: boolean;
          textPreservedVerbatim: boolean;
        };
      }
    ).__run;
    return runner(payloadKind);
  },
  expect: {
    'img-onerror': {
      params: { payloadKind: 'img-onerror' },
      treatment: {
        payloadKind: 'img-onerror',
        childElementCount: 0,
        hasFirstElementChild: false,
        firstChildTag: null,
        hasHandlerAttribute: false,
        textPreservedVerbatim: true,
      },
      control: {
        payloadKind: 'img-onerror',
        childElementCount: 1,
        hasFirstElementChild: true,
        firstChildTag: 'img',
        hasHandlerAttribute: true,
        textPreservedVerbatim: false,
      },
    },
    'svg-onload': {
      params: { payloadKind: 'svg-onload' },
      treatment: {
        payloadKind: 'svg-onload',
        childElementCount: 0,
        hasFirstElementChild: false,
        firstChildTag: null,
        hasHandlerAttribute: false,
        textPreservedVerbatim: true,
      },
      control: {
        payloadKind: 'svg-onload',
        childElementCount: 1,
        hasFirstElementChild: true,
        firstChildTag: 'svg',
        hasHandlerAttribute: true,
        textPreservedVerbatim: false,
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
