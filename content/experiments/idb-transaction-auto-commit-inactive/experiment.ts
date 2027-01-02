import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'idb-transaction-auto-commit-inactive',
  title: 'IDB transaction auto-commits after macrotask and throws TransactionInactiveError',
  question:
    'Does awaiting a macrotask inside an IndexedDB transaction cause the next store.put() to throw TransactionInactiveError, while synchronous chaining succeeds?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="result">Ready</div>`,
    js: `
window.__runIDBAutoCommit = async () => {
  const dbName = 'test_db_' + Math.random().toString(36).slice(2);
  const request = indexedDB.open(dbName, 1);
  const db = await new Promise((resolve, reject) => {
    request.onupgradeneeded = (e) => {
      e.target.result.createObjectStore('store');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  let secondWriteOk = false;
  let errorName = null;
  let macrotaskDone = Promise.resolve();
  await new Promise((resolve) => {
    const tx = db.transaction('store', 'readwrite');
    const store = tx.objectStore('store');
    const req1 = store.put('value1', 'key1');
    req1.onsuccess = () => {
      /*@variant*/
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
  await macrotaskDone;
  db.close();
  indexedDB.deleteDatabase(dbName);
  return { secondWriteOk, errorName };
};`,
  },
  variants: {
    treatment: {
      label: 'Await macrotask before second store.put()',
      js: `if (false && true) { const req2 = store.put('value2', 'key2'); req2.onsuccess = () => { secondWriteOk = true; }; } else { macrotaskDone = new Promise((r) => setTimeout(() => { try { store.put('value2', 'key2'); secondWriteOk = true; } catch (err) { errorName = err && err.name ? err.name : 'Error'; } r(); }, 15)); }`,
    },
    control: {
      label: 'Chain second store.put() synchronously in onsuccess',
      js: `const req2 = store.put('value2', 'key2'); req2.onsuccess = () => { secondWriteOk = true; };`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'false && ',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runIDBAutoCommit: () => Promise<{ secondWriteOk: boolean; errorName: string | null }>;
      }
    ).__runIDBAutoCommit;
    return await runner();
  },
  expect: {
    'idb-auto-commit': {
      treatment: {
        secondWriteOk: false,
        errorName: 'TransactionInactiveError',
      },
      control: {
        secondWriteOk: true,
        errorName: null,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
