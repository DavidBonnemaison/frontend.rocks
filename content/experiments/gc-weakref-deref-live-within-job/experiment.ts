import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'gc-weakref-deref-live-within-job',
  title: 'WeakRef.deref keeps target live in turn; unregister removes cell',
  question:
    'Does WeakRef.deref return the identical target within a turn while FinalizationRegistry.unregister removes the cell?',
  kind: 'fixture',
  fixture: {
    html: '<div id="gc-probe"><span id="status">ready</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = (payloadSize) => {
  const bytes = new Uint8Array(payloadSize * 1024);
  const target = { byteLength: bytes.length };
  const ref = new WeakRef(target);
  const first = ref.deref();
  const second = ref.deref();

  const registry = new FinalizationRegistry(() => {});
  const token = {};
  registry.register(target, 'cleanup-held', token);

  let primitiveThrewTypeError = false;
  try {
    new WeakRef(window.__useWeakPrimitives ? 42 : Object(42));
  } catch (err) {
    primitiveThrewTypeError = err instanceof TypeError;
  }

  const firstUnregister = window.__useWeakPrimitives
    ? registry.unregister(token)
    : registry.unregister({});
  const secondUnregister = registry.unregister(token);

  document.getElementById('status').textContent =
    first === target && second === target ? 'live-in-turn' : 'reclaimed';

  return {
    sameTurnIdentity: first === target && second === target && first === second,
    payloadBytes: first ? first.byteLength : 0,
    primitiveThrewTypeError,
    firstUnregister,
    secondUnregister,
  };
};
`,
  },
  params: {
    payloadSize: {
      kind: 'range',
      label: 'Payload Size',
      min: 1,
      max: 4,
      step: 3,
      default: 1,
      unit: 'kb',
    },
  },
  variants: {
    treatment: {
      label: 'WeakRef target, primitive TypeError check, matching unregister',
      js: 'window.__useWeakPrimitives = true;',
    },
    control: {
      label: 'Object-wrapped primitive and mismatched unregister token',
      js: 'window.__useWeakPrimitives = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useWeakPrimitives = true;',
  },
  observe: async (ctx) => {
    const payloadSize = typeof ctx.params.payloadSize === 'number' ? ctx.params.payloadSize : 1;
    const runner = (
      ctx.win as unknown as {
        __run: (size: number) => {
          sameTurnIdentity: boolean;
          payloadBytes: number;
          primitiveThrewTypeError: boolean;
          firstUnregister: boolean;
          secondUnregister: boolean;
        };
      }
    ).__run;
    return runner(payloadSize);
  },
  expect: {
    'payload-1kb': {
      params: { payloadSize: 1 },
      treatment: {
        sameTurnIdentity: true,
        payloadBytes: 1024,
        primitiveThrewTypeError: true,
        firstUnregister: true,
        secondUnregister: false,
      },
      control: {
        sameTurnIdentity: true,
        payloadBytes: 1024,
        primitiveThrewTypeError: false,
        firstUnregister: false,
        secondUnregister: true,
      },
    },
    'payload-4kb': {
      params: { payloadSize: 4 },
      treatment: {
        sameTurnIdentity: true,
        payloadBytes: 4096,
        primitiveThrewTypeError: true,
        firstUnregister: true,
        secondUnregister: false,
      },
      control: {
        sameTurnIdentity: true,
        payloadBytes: 4096,
        primitiveThrewTypeError: false,
        firstUnregister: false,
        secondUnregister: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
