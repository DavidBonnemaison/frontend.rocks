import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'command-log-replay-determinism',
  title: 'Pure command log replay produces identical state across runs',
  question: 'Does replaying an immutable append-only command log through a pure reducer reproduce the exact target state compared to omitting a command or replaying out of order?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: '#out { font-family: monospace; padding: 12px; }',
    js: `
window.__replayLog = () => {
  const initial = { count: 0, label: 'init' };
  const commands = [
    { type: 'ADD', delta: 5 },
    { type: 'MUL', factor: 2 },
    { type: 'SET_LABEL', label: 'done' },
  ];
  const reduce = (state, cmd) => {
    if (cmd.type === 'ADD') return { ...state, count: state.count + cmd.delta };
    if (cmd.type === 'MUL') return { ...state, count: state.count * cmd.factor };
    if (cmd.type === 'SET_LABEL') return { ...state, label: cmd.label };
    return state;
  };
  /*@variant*/
  const firstRun = structuredClone(log).reduce(reduce, initial);
  const secondRun = structuredClone(log).reduce(reduce, initial);
  return {
    finalCount: firstRun.count,
    finalLabel: firstRun.label,
    deterministic: firstRun.count === secondRun.count && firstRun.label === secondRun.label,
  };
};
`,
  },
  variants: {
    treatment: {
      label: 'Ordered append-only command log',
      js: `
const log = [...commands];
log.push({ type: 'ADD', delta: 3 });`,
    },
    control: {
      label: 'Reordered command log',
      js: `
const log = [commands[1], commands[0], commands[2]];
log.push({ type: 'ADD', delta: 3 });`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: "log.push({ type: 'ADD', delta: 3 });",
  },
  observe: async (ctx) => {
    await ctx.settle();
    const fn = (ctx.win as unknown as {
      __replayLog: () => { finalCount: number; finalLabel: string; deterministic: boolean };
    }).__replayLog;
    return fn();
  },
  expect: {
    'command-order-determines-state': {
      treatment: { finalCount: 13, finalLabel: 'done', deterministic: true },
      control: { finalCount: 8, finalLabel: 'done', deterministic: true },
    },
  },
  viewport: { width: 640, height: 320 },
});
