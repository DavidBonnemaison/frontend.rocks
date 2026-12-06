import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fetch-headers-case-insensitive-lookup',
  title: 'Headers normalizes names case-insensitively and Response preserves status',
  question: 'Does Headers match mixed-case names case-insensitively while Response preserves non-2xx status and ok=false?',
  kind: 'fixture',
  fixture: {
    html: '<p id="probe">Headers and Response status probe</p>',
    js: `
window.__run = (statusStr) => {
  const status = Number(statusStr);
  const rawHeaders = {
    'X-Replay-Hit': 'har',
    'Content-Type': 'application/json',
  };

  if (window.__useFetchHeaders) {
    const headers = new Headers(rawHeaders);
    const res = new Response('{"source":"har"}', { status, headers });
    return {
      status: res.status,
      ok: res.ok,
      replayHeader: res.headers.get('x-replay-hit'),
      contentType: res.headers.get('CONTENT-TYPE'),
      hasMixedCase: res.headers.has('X-REPLAY-HIT'),
    };
  }

  const res = new Response('{"source":"har"}', { status });
  return {
    status: res.status,
    ok: res.ok,
    replayHeader: Object.prototype.hasOwnProperty.call(rawHeaders, 'x-replay-hit')
      ? rawHeaders['x-replay-hit']
      : null,
    contentType: Object.prototype.hasOwnProperty.call(rawHeaders, 'CONTENT-TYPE')
      ? rawHeaders['CONTENT-TYPE']
      : null,
    hasMixedCase: Object.prototype.hasOwnProperty.call(rawHeaders, 'X-REPLAY-HIT'),
  };
};
`,
  },
  params: {
    statusCode: {
      kind: 'select',
      label: 'HTTP status code',
      options: ['404', '500', '200'],
      default: '404',
    },
  },
  variants: {
    treatment: {
      label: 'Headers instance with case-insensitive lookup',
      js: 'window.__useFetchHeaders = true;',
    },
    control: {
      label: 'Plain object case-sensitive header lookup',
      js: 'window.__useFetchHeaders = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useFetchHeaders = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const statusCode = typeof ctx.params.statusCode === 'string' ? ctx.params.statusCode : '404';
    const runner = (
      ctx.win as unknown as {
        __run: (s: string) => {
          status: number;
          ok: boolean;
          replayHeader: string | null;
          contentType: string | null;
          hasMixedCase: boolean;
        };
      }
    ).__run;
    return runner(statusCode);
  },
  expect: {
    'status-404-headers-normalized': {
      params: { statusCode: '404' },
      treatment: {
        status: 404,
        ok: false,
        replayHeader: 'har',
        contentType: 'application/json',
        hasMixedCase: true,
      },
      control: {
        status: 404,
        ok: false,
        replayHeader: null,
        contentType: null,
        hasMixedCase: false,
      },
    },
    'status-500-headers-normalized': {
      params: { statusCode: '500' },
      treatment: {
        status: 500,
        ok: false,
        replayHeader: 'har',
        contentType: 'application/json',
        hasMixedCase: true,
      },
      control: {
        status: 500,
        ok: false,
        replayHeader: null,
        contentType: null,
        hasMixedCase: false,
      },
    },
    'status-200-headers-normalized': {
      params: { statusCode: '200' },
      treatment: {
        status: 200,
        ok: true,
        replayHeader: 'har',
        contentType: 'application/json',
        hasMixedCase: true,
      },
      control: {
        status: 200,
        ok: true,
        replayHeader: null,
        contentType: null,
        hasMixedCase: false,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
