import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'idb-readwrite-store-serialization',
  title: 'IDB readwrite transactions serialize overlapping store access',
  question:
    'Do overlapping readwrite transactions on the same object store execute serially so tx2 observes tx1 writes and completes after tx1?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="result">Ready</div>`,
    js: `
window.__runIDBSerialization = async () => {
  const dbName = 'test_db_ser_' + Math.random().toString(36).slice(2);
  const request = indexedDB.open(dbName, 1);
  const db = await new Promise((resolve, reject) => {
    request.onupgradeneeded = (e) => {
      const store = e.target.result.createObjectStore('store');
      store.put('initial', 'k1');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  /*@variant*/
  const order = [];
  let tx2ReadValue = null;
  await new Promise((resolve, reject) => {
    const tx1 = db.transaction('store', mode);
    const s1 = tx1.objectStore('store');
    if (mode === 'readwrite') {
      s1.put('updated-by-tx1', 'k1');
    } else {
      s1.get('k1');
    }
    const tx2 = db.transaction('store', mode);
    const r2 = tx2.objectStore('store').get('k1');
    r2.onsuccess = () => {
      tx2ReadValue = r2.result;
    };
    let done = 0;
    const finish = () => {
      done += 1;
      if (done === 2) resolve();
    };
    tx1.oncomplete = () => { order.push('tx1'); finish(); };
    tx2.oncomplete = () => { order.push('tx2'); finish(); };
    tx1.onerror = () => reject(tx1.error);
    tx2.onerror = () => reject(tx2.error);
  });
  db.close();
  indexedDB.deleteDatabase(dbName);
  return { tx2ReadValue, sawUpdated: tx2ReadValue === 'updated-by-tx1' };
};`,
  },
  variants: {
    treatment: {
      label: 'Overlapping readwrite transactions serialize on store',
      js: `const mode = 'readwrite';`,
    },
    control: {
      label: 'Overlapping readonly transactions read initial value',
      js: `const mode = 'readonly';`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: `'readwrite'`,
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runIDBSerialization: () => Promise<{ tx2ReadValue: string | null; sawUpdated: boolean }>;
      }
    ).__runIDBSerialization;
    return await runner();
  },
  expect: {
    'idb-readwrite-serialization': {
      treatment: {
        tx2ReadValue: 'updated-by-tx1',
        sawUpdated: true,
      },
      control: {
        tx2ReadValue: 'initial',
        sawUpdated: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
