import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fetch-response-clone-replay-body',
  title: 'Response.clone() enables reading a JSON body twice without TypeError',
  question: 'Can a JSON Response body be read twice when cloned via response.clone() versus read directly?',
  kind: 'fixture',
  fixture: {
    html: '<p id="probe">Response clone body probe</p>',
    js: `
window.__run = async (statusStr) => {
  const status = Number(statusStr);
  const res = new Response(JSON.stringify({ status, replayed: true }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
  const usedBeforeFirstRead = res.bodyUsed;
  let firstRead = null;
  let secondRead = null;
  let secondReadError = null;
  let usedAfterFirstRead = false;

  if (window.__cloneBeforeRead) {
    const copy = res.clone();
    firstRead = await res.json();
    usedAfterFirstRead = res.bodyUsed;
    try {
      secondRead = await copy.json();
    } catch (err) {
      secondReadError = err && err.name ? err.name : 'Error';
    }
  } else {
    firstRead = await res.json();
    usedAfterFirstRead = res.bodyUsed;
    try {
      secondRead = await res.json();
    } catch (err) {
      secondReadError = err && err.name ? err.name : 'Error';
    }
  }

  return {
    status: res.status,
    usedBeforeFirstRead,
    usedAfterFirstRead,
    firstOk: firstRead !== null && firstRead.replayed === true,
    secondOk: secondRead !== null && secondRead.replayed === true,
    secondReadError,
  };
};
`,
  },
  params: {
    statusCode: {
      kind: 'select',
      label: 'Response status code',
      options: ['200', '201', '404'],
      default: '200',
    },
  },
  variants: {
    treatment: {
      label: 'Clone response with response.clone() before reading',
      js: 'window.__cloneBeforeRead = true;',
    },
    control: {
      label: 'Read uncloned response body twice',
      js: 'window.__cloneBeforeRead = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__cloneBeforeRead = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const statusCode = typeof ctx.params.statusCode === 'string' ? ctx.params.statusCode : '200';
    const runner = (
      ctx.win as unknown as {
        __run: (s: string) => Promise<{
          status: number;
          usedBeforeFirstRead: boolean;
          usedAfterFirstRead: boolean;
          firstOk: boolean;
          secondOk: boolean;
          secondReadError: string | null;
        }>;
      }
    ).__run;
    return await runner(statusCode);
  },
  expect: {
    'clone-replays-200': {
      params: { statusCode: '200' },
      treatment: {
        status: 200,
        usedBeforeFirstRead: false,
        usedAfterFirstRead: true,
        firstOk: true,
        secondOk: true,
        secondReadError: null,
      },
      control: {
        status: 200,
        usedBeforeFirstRead: false,
        usedAfterFirstRead: true,
        firstOk: true,
        secondOk: false,
        secondReadError: 'TypeError',
      },
    },
    'clone-replays-404': {
      params: { statusCode: '404' },
      treatment: {
        status: 404,
        usedBeforeFirstRead: false,
        usedAfterFirstRead: true,
        firstOk: true,
        secondOk: true,
        secondReadError: null,
      },
      control: {
        status: 404,
        usedBeforeFirstRead: false,
        usedAfterFirstRead: true,
        firstOk: true,
        secondOk: false,
        secondReadError: 'TypeError',
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
