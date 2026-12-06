import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'coop-coep-non-isolated-flag-false',
  title: 'Non-isolated document reports crossOriginIsolated false',
  question:
    'Does a document without COOP and COEP report crossOriginIsolated as false and take the ArrayBuffer fallback?',
  kind: 'fixture',
  fixture: {
    html: '<div id="probe"><span id="flag"></span><span id="mode"></span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #probe { display: flex; gap: 8px; }',
    js: `
window.__run = (byteLength) => {
  const flagEl = document.getElementById('flag');
  const modeEl = document.getElementById('mode');
  const isolated = window.crossOriginIsolated === true;
  let mode = 'unguarded-non-isolated';
  let bufferByteLength = 0;

  if (window.__useIsolationGate) {
    const buffer =
      isolated && typeof SharedArrayBuffer === 'function'
        ? new SharedArrayBuffer(byteLength)
        : new ArrayBuffer(byteLength);
    mode = buffer instanceof ArrayBuffer ? 'array-buffer-fallback' : 'shared-array-buffer';
    bufferByteLength = buffer.byteLength;
  }

  flagEl.textContent = String(window.crossOriginIsolated);
  modeEl.textContent = mode;

  return {
    crossOriginIsolated: window.crossOriginIsolated,
    mode,
    bufferByteLength,
  };
};
`,
  },
  params: {
    byteLength: {
      kind: 'range',
      label: 'Buffer Size (bytes)',
      min: 256,
      max: 4096,
      step: 256,
      default: 1024,
    },
  },
  variants: {
    treatment: {
      label: 'Guard SharedArrayBuffer on crossOriginIsolated with fallback',
      js: 'window.__useIsolationGate = true;',
    },
    control: {
      label: 'Skip isolation guard in non-isolated document',
      js: 'window.__useIsolationGate = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useIsolationGate = true;',
  },
  observe: async (ctx) => {
    const byteLength = typeof ctx.params.byteLength === 'number' ? ctx.params.byteLength : 1024;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => {
          crossOriginIsolated: boolean;
          mode: string;
          bufferByteLength: number;
        };
      }
    ).__run;
    return runner(byteLength);
  },
  expect: {
    'non-isolated-fallback-1024': {
      params: { byteLength: 1024 },
      treatment: {
        crossOriginIsolated: false,
        mode: 'array-buffer-fallback',
        bufferByteLength: 1024,
      },
      control: {
        crossOriginIsolated: false,
        mode: 'unguarded-non-isolated',
        bufferByteLength: 0,
      },
    },
    'non-isolated-fallback-4096': {
      params: { byteLength: 4096 },
      treatment: {
        crossOriginIsolated: false,
        mode: 'array-buffer-fallback',
        bufferByteLength: 4096,
      },
      control: {
        crossOriginIsolated: false,
        mode: 'unguarded-non-isolated',
        bufferByteLength: 0,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
