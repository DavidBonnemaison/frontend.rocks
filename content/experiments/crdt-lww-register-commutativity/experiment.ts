import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'crdt-lww-register-commutativity',
  title: 'LWW-Register CRDT merge converges regardless of arrival order',
  question:
    'Does an LWW-Register merge on (ts, replica) produce identical state for merge(A, B) and merge(B, A), unlike naive last-arriving overwrite?',
  kind: 'fixture',
  fixture: {
    html: '<div id="lww-probe">ready</div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__runLww = () => {
  const a = { value: 'draft-r1', ts: 10, replica: 'r1' };
  const b = { value: 'draft-r2', ts: 20, replica: 'r2' };

  const mergeLww = (local, remote) => {
    if (remote.ts > local.ts) return remote;
    if (remote.ts === local.ts && remote.replica > local.replica) return remote;
    return local;
  };

  const mergeNaive = (_local, remote) => remote;

  const mergeFn = window.__useLwwMerge ? mergeLww : mergeNaive;
  const ab = mergeFn(a, b);
  const ba = mergeFn(b, a);

  const converged =
    ab.value === ba.value && ab.ts === ba.ts && ab.replica === ba.replica;

  const el = document.getElementById('lww-probe');
  if (el) {
    el.textContent = converged ? ab.replica + ':' + ab.ts : 'diverged';
  }

  return {
    abTs: ab.ts,
    abReplica: ab.replica,
    abValue: ab.value,
    baTs: ba.ts,
    baReplica: ba.replica,
    baValue: ba.value,
    converged,
    winnerText: el ? el.textContent : null,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Commutative LWW-Register merge on (ts, replica)',
      js: 'window.__useLwwMerge = true;',
    },
    control: {
      label: 'Naive last-arriving overwrite without timestamps',
      js: 'window.__useLwwMerge = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useLwwMerge = true;',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runLww: () => {
          abTs: number;
          abReplica: string;
          abValue: string;
          baTs: number;
          baReplica: string;
          baValue: string;
          converged: boolean;
          winnerText: string | null;
        };
      }
    ).__runLww;
    return runner();
  },
  expect: {
    'out-of-order-concurrent': {
      treatment: {
        abTs: 20,
        abReplica: 'r2',
        abValue: 'draft-r2',
        baTs: 20,
        baReplica: 'r2',
        baValue: 'draft-r2',
        converged: true,
        winnerText: 'r2:20',
      },
      control: {
        abTs: 20,
        abReplica: 'r2',
        abValue: 'draft-r2',
        baTs: 10,
        baReplica: 'r1',
        baValue: 'draft-r1',
        converged: false,
        winnerText: 'diverged',
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
