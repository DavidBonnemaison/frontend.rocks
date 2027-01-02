import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'crdt-gcounter-vector-merge',
  title: 'G-Counter vector Math.max merge stays idempotent on re-merge',
  question:
    'Does element-wise Math.max over G-Counter vectors converge to { r1: 3, r2: 4 } (total 7) across repeated merges, while naive addition double-counts?',
  kind: 'fixture',
  fixture: {
    html: '<div id="gcounter-probe">ready</div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__runGCounter = () => {
  const replicaA = { r1: 3, r2: 1 };
  const replicaB = { r1: 2, r2: 4 };

  const mergeMax = (a, b) => ({
    r1: Math.max(a.r1, b.r1),
    r2: Math.max(a.r2, b.r2),
  });

  const mergeAdd = (a, b) => ({
    r1: a.r1 + b.r1,
    r2: a.r2 + b.r2,
  });

  const mergeFn = window.__useMaxMerge ? mergeMax : mergeAdd;
  const once = mergeFn(replicaA, replicaB);
  const remerged = mergeFn(once, replicaB);

  const sum = (v) => v.r1 + v.r2;
  const idempotent =
    once.r1 === remerged.r1 &&
    once.r2 === remerged.r2 &&
    sum(once) === sum(remerged);

  const el = document.getElementById('gcounter-probe');
  if (el) {
    el.textContent = String(sum(remerged));
  }

  return {
    onceR1: once.r1,
    onceR2: once.r2,
    onceTotal: sum(once),
    remergedR1: remerged.r1,
    remergedR2: remerged.r2,
    remergedTotal: sum(remerged),
    idempotent,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Element-wise Math.max G-Counter vector merge',
      js: 'window.__useMaxMerge = true;',
    },
    control: {
      label: 'Naive vector addition across repeated merges',
      js: 'window.__useMaxMerge = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useMaxMerge = true;',
  },
  observe: (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runGCounter: () => {
          onceR1: number;
          onceR2: number;
          onceTotal: number;
          remergedR1: number;
          remergedR2: number;
          remergedTotal: number;
          idempotent: boolean;
        };
      }
    ).__runGCounter;
    return runner();
  },
  expect: {
    'remerge-idempotence': {
      treatment: {
        onceR1: 3,
        onceR2: 4,
        onceTotal: 7,
        remergedR1: 3,
        remergedR2: 4,
        remergedTotal: 7,
        idempotent: true,
      },
      control: {
        onceR1: 5,
        onceR2: 5,
        onceTotal: 10,
        remergedR1: 7,
        remergedR2: 9,
        remergedTotal: 16,
        idempotent: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
