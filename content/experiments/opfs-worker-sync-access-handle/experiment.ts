import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'opfs-worker-sync-access-handle',
  title: 'FileSystemSyncAccessHandle is exposed only in dedicated workers',
  question:
    'Is FileSystemSyncAccessHandle and FileSystemFileHandle.prototype.createSyncAccessHandle exposed inside a dedicated worker but absent on Window?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__run = async () => {
  /*@variant*/
};`,
  },
  variants: {
    treatment: {
      label: 'Check exposure inside DedicatedWorkerGlobalScope',
      js: `
const code = \`
self.onmessage = () => {
  self.postMessage({
    hasSyncHandleClass: false && true ? false : typeof self.FileSystemSyncAccessHandle === 'function',
    hasCreateSyncMethod:
      typeof self.FileSystemFileHandle !== 'undefined' &&
      typeof self.FileSystemFileHandle.prototype.createSyncAccessHandle === 'function',
  });
};
\`;
const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
const w = new Worker(url);
const res = await new Promise((resolve) => {
  w.onmessage = (ev) => resolve(ev.data);
  w.postMessage('check');
});
w.terminate();
URL.revokeObjectURL(url);
return res;`,
    },
    control: {
      label: 'Check exposure on main-thread Window scope',
      js: `
return {
  hasSyncHandleClass: typeof window.FileSystemSyncAccessHandle === 'function',
  hasCreateSyncMethod:
    typeof window.FileSystemFileHandle !== 'undefined' &&
    typeof window.FileSystemFileHandle.prototype.createSyncAccessHandle === 'function',
};`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'false && ',
  },
  observe: async (ctx) => {
    const run = (
      ctx.win as unknown as {
        __run: () => Promise<{ hasSyncHandleClass: boolean; hasCreateSyncMethod: boolean }>;
      }
    ).__run;
    return await run();
  },
  expect: {
    'opfs-sync-worker-only': {
      treatment: {
        hasSyncHandleClass: true,
        hasCreateSyncMethod: true,
      },
      control: {
        hasSyncHandleClass: false,
        hasCreateSyncMethod: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
