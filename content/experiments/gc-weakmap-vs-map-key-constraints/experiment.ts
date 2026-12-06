import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'gc-weakmap-vs-map-key-constraints',
  title: 'WeakMap rejects primitive keys and omits size and iteration',
  question:
    'Does WeakMap reject primitive keys with TypeError and omit size and iteration unlike Map?',
  kind: 'fixture',
  fixture: {
    html: '<div id="weak-collection-probe"><span id="mode">idle</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (primitiveKeyKind) => {
  const objKey = { id: 1 };
  const primKey = primitiveKeyKind === 'number-key' ? 42 : 'k1';
  const col = window.__useWeakCollection ? new WeakMap() : new Map();
  const set = window.__useWeakCollection ? new WeakSet() : new Set();

  col.set(objKey, 'bound');
  set.add(objKey);

  let mapRejectedPrimitive = false;
  try {
    col.set(primKey, 'value');
  } catch (err) {
    mapRejectedPrimitive = err instanceof TypeError;
  }

  let setRejectedPrimitive = false;
  try {
    set.add(primKey);
  } catch (err) {
    setRejectedPrimitive = err instanceof TypeError;
  }

  document.getElementById('mode').textContent = window.__useWeakCollection ? 'weak' : 'strong';

  return {
    mapRejectedPrimitive,
    setRejectedPrimitive,
    hasSizeProperty: 'size' in col,
    isIterable: typeof col[Symbol.iterator] === 'function',
    hasKeysMethod: typeof col.keys === 'function',
    objLookupMatched: col.get(objKey) === 'bound' && set.has(objKey),
  };
};
`,
  },
  params: {
    primitiveKey: {
      kind: 'select',
      label: 'Primitive Key',
      options: ['string-key', 'number-key'],
      default: 'string-key',
    },
  },
  variants: {
    treatment: {
      label: 'WeakMap and WeakSet collections',
      js: 'window.__useWeakCollection = true;',
    },
    control: {
      label: 'Strong Map and Set collections',
      js: 'window.__useWeakCollection = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useWeakCollection = true;',
  },
  observe: async (ctx) => {
    const keyKind =
      typeof ctx.params.primitiveKey === 'string' ? ctx.params.primitiveKey : 'string-key';
    const runner = (
      ctx.win as unknown as {
        __run: (kind: string) => {
          mapRejectedPrimitive: boolean;
          setRejectedPrimitive: boolean;
          hasSizeProperty: boolean;
          isIterable: boolean;
          hasKeysMethod: boolean;
          objLookupMatched: boolean;
        };
      }
    ).__run;
    return runner(keyKind);
  },
  expect: {
    'primitive-string-key': {
      params: { primitiveKey: 'string-key' },
      treatment: {
        mapRejectedPrimitive: true,
        setRejectedPrimitive: true,
        hasSizeProperty: false,
        isIterable: false,
        hasKeysMethod: false,
        objLookupMatched: true,
      },
      control: {
        mapRejectedPrimitive: false,
        setRejectedPrimitive: false,
        hasSizeProperty: true,
        isIterable: true,
        hasKeysMethod: true,
        objLookupMatched: true,
      },
    },
    'primitive-number-key': {
      params: { primitiveKey: 'number-key' },
      treatment: {
        mapRejectedPrimitive: true,
        setRejectedPrimitive: true,
        hasSizeProperty: false,
        isIterable: false,
        hasKeysMethod: false,
        objLookupMatched: true,
      },
      control: {
        mapRejectedPrimitive: false,
        setRejectedPrimitive: false,
        hasSizeProperty: true,
        isIterable: true,
        hasKeysMethod: true,
        objLookupMatched: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
