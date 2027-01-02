import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'regexp-dot-unicode-surrogate-matching',
  title: 'Wildcard Dot Matches 16-bit Surrogate Without Unicode Flag',
  question: 'Does /./ match an isolated 16-bit surrogate code unit while /./u matches the full astral code point?',
  kind: 'fixture',
  fixture: {
    html: '<div id="output"></div>',
    js: `
      const astralChar = '\uD83D\uDE00'; // 😀 (astral plane U+1F600, UTF-16 surrogate pair)
      /*@variant*/
    `,
  },
  variants: {
    treatment: {
      label: 'Wildcard regex without unicode flag (/./)',
      js: `
        const match = /./.exec(astralChar);
        window.__result = {
          matchedLength: match ? match[0].length : 0,
          charCode: match ? match[0].charCodeAt(0) : 0,
        };
      `,
    },
    control: {
      label: 'Wildcard regex with unicode flag (/./u)',
      js: `
        const match = /./u.exec(astralChar);
        window.__result = {
          matchedLength: match ? match[0].length : 0,
          charCode: match ? match[0].charCodeAt(0) : 0,
        };
      `,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'const match = /./.exec(astralChar);',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const res = (ctx.win as unknown as { __result?: { matchedLength: number; charCode: number } }).__result;
    return res || { matchedLength: -1, charCode: -1 };
  },
  expect: {
    'dot-surrogate-vs-astral': {
      treatment: { matchedLength: 1, charCode: 0xd83d },
      control: { matchedLength: 2, charCode: 0xd83d },
    },
  },
});
