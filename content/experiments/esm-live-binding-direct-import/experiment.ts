import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'esm-live-binding-direct-import',
  title: 'ESM direct named imports reflect subsequent live mutations',
  question: 'Does a directly imported named identifier reflect changes after the exporting module mutates its exported let variable?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output">pending</div>',
  },
  params: {
    increment: {
      kind: 'range',
      label: 'Increment Amount',
      min: 1,
      max: 10,
      step: 1,
      default: 5,
    },
  },
  variants: {
    treatment: {
      label: 'Live ESM binding via import',
      js: 'const delta = (window.__params && window.__params.increment) || 1; const blobA = new Blob(["export let count = 0; export function inc(step) { count += step; }"], { type: "text/javascript" }); const urlA = URL.createObjectURL(blobA); const blobB = new Blob(["import { count, inc } from \x27" + urlA + "\x27; inc(" + delta + "); window.__result = { value: count, isLive: count === " + delta + " };"], { type: "text/javascript" }); const script = document.createElement("script"); script.type = "module"; script.src = URL.createObjectURL(blobB); document.head.appendChild(script);',
    },
    control: {
      label: 'Value copy snapshot',
      js: 'const delta = (window.__params && window.__params.increment) || 1; const blobA = new Blob(["export let count = 0; export function inc(step) { count += step; }"], { type: "text/javascript" }); const urlA = URL.createObjectURL(blobA); const blobB = new Blob(["import { count, inc } from \x27" + urlA + "\x27; const snapshot = count; inc(" + delta + "); window.__result = { value: snapshot, isLive: snapshot === " + delta + " };"], { type: "text/javascript" }); const script = document.createElement("script"); script.type = "module"; script.src = URL.createObjectURL(blobB); document.head.appendChild(script);',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__result = { value: count, isLive: count === ',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result?: { value: number; isLive: boolean } }).__result;
    return res || { value: -1, isLive: false };
  },
  expect: {
    'live-binding-reflects-mutation': {
      params: { increment: 5 },
      treatment: { value: 5, isLive: true },
      control: { value: 0, isLive: false },
    },
  },
});
