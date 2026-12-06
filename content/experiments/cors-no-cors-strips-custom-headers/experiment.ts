import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'cors-no-cors-strips-custom-headers',
  title: 'no-cors Request drops custom headers kept by cors mode',
  question:
    'Does Request mode "no-cors" strip non-safelisted custom headers that mode "cors" preserves?',
  kind: 'fixture',
  fixture: {
    html: '<div id="probe"></div>',
    css: 'body { margin: 0; }',
    js: `
window.__run = (headerName) => {
  const mode = window.__useNoCors ? 'no-cors' : 'cors';
  const req = new Request('https://cross.test/api', {
    method: 'POST',
    mode,
    headers: {
      [headerName]: 'val',
      'Content-Type': 'text/plain',
    },
  });
  return {
    mode: req.mode,
    customHeaderPreserved: req.headers.has(headerName),
    contentTypePreserved: req.headers.get('content-type') === 'text/plain',
  };
};
`,
  },
  params: {
    headerName: {
      kind: 'select',
      label: 'Custom Header',
      options: ['Authorization', 'X-Custom-Token'],
      default: 'Authorization',
    },
  },
  variants: {
    treatment: {
      label: 'Request constructed with mode: "no-cors"',
      js: 'window.__useNoCors = true;',
    },
    control: {
      label: 'Request constructed with mode: "cors"',
      js: 'window.__useNoCors = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useNoCors = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const headerName =
      typeof ctx.params.headerName === 'string' ? ctx.params.headerName : 'Authorization';
    const runner = (
      ctx.win as unknown as {
        __run: (h: string) => {
          mode: string;
          customHeaderPreserved: boolean;
          contentTypePreserved: boolean;
        };
      }
    ).__run;
    return runner(headerName);
  },
  expect: {
    'strip-authorization': {
      params: { headerName: 'Authorization' },
      treatment: {
        mode: 'no-cors',
        customHeaderPreserved: false,
        contentTypePreserved: true,
      },
      control: {
        mode: 'cors',
        customHeaderPreserved: true,
        contentTypePreserved: true,
      },
    },
    'strip-x-custom-token': {
      params: { headerName: 'X-Custom-Token' },
      treatment: {
        mode: 'no-cors',
        customHeaderPreserved: false,
        contentTypePreserved: true,
      },
      control: {
        mode: 'cors',
        customHeaderPreserved: true,
        contentTypePreserved: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
