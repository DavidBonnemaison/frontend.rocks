import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'regexp-surrogate-pair-backtracking-split',
  title: 'RegExp without unicode mode splits astral surrogate pairs during backtracking',
  question: 'Does a RegExp without the /u or /v flag treat an astral surrogate pair as individual code units and capture an isolated lead surrogate during quantified matching?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    css: '#output { font-family: monospace; white-space: pre; }',
    js: `
      const astralChar = '\uD83D\uDE00'; // 😀 Grinning Face U+1F600
      const input = astralChar + 'x';
      /*@variant*/
    `,
  },
  variants: {
    treatment: {
      label: 'Pattern without unicode flag: /^(.)*?x$/',
      js: `
        const regex = /^(.)*?x$/;
        const match = input.match(regex);
        window.__result = match ? {
          matched: true,
          capturedCodeLength: match[1].length,
          capturedCodePoint: match[1].charCodeAt(0).toString(16).toUpperCase(),
        } : null;
      `,
    },
    control: {
      label: 'Pattern with unicode flag: /^(.)*?x$/u',
      js: `
        const regex = /^(.)*?x$/u;
        const match = input.match(regex);
        window.__result = match ? {
          matched: true,
          capturedCodeLength: match[1].length,
          capturedCodePoint: match[1].codePointAt(0).toString(16).toUpperCase(),
        } : null;
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'const regex = /^(.)*?x$/;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result: { matched: boolean; capturedCodeLength: number; capturedCodePoint: string } | null }).__result;
    return res;
  },
  expect: {
    'surrogate-pair-split': {
      treatment: {
        matched: true,
        capturedCodeLength: 1,
        capturedCodePoint: 'DE00',
      },
      control: {
        matched: true,
        capturedCodeLength: 2,
        capturedCodePoint: '1F600',
      },
    },
  },
  viewport: { width: 640, height: 320 },
});
