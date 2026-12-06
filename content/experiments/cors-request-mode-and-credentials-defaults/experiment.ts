import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'cors-request-mode-and-credentials-defaults',
  title: 'Request defaults to cors/same-origin and no-cors rejects PUT',
  question:
    'Does Request default to cors and same-origin, accept credentials include, and throw TypeError on non-safelisted no-cors methods?',
  kind: 'fixture',
  fixture: {
    html: '<div id="probe"></div>',
    css: 'body { margin: 0; }',
    js: `
window.__run = (unsafeMethod) => {
  if (window.__applyOptions) {
    const credReq = new Request('https://cross.test/api', { credentials: 'include' });
    let noCorsError = 'none';
    try {
      new Request('https://cross.test/api', { mode: 'no-cors', method: unsafeMethod });
    } catch (err) {
      noCorsError = err && err.name ? err.name : 'Error';
    }
    return {
      mode: credReq.mode,
      credentials: credReq.credentials,
      noCorsMethodError: noCorsError,
    };
  }

  const defaultReq = new Request('https://cross.test/api');
  let safeNoCorsError = 'none';
  try {
    new Request('https://cross.test/api', { mode: 'no-cors', method: 'GET' });
  } catch (err) {
    safeNoCorsError = err && err.name ? err.name : 'Error';
  }
  return {
    mode: defaultReq.mode,
    credentials: defaultReq.credentials,
    noCorsMethodError: safeNoCorsError,
  };
};
`,
  },
  params: {
    unsafeMethod: {
      kind: 'select',
      label: 'Non-Safelisted Method',
      options: ['PUT', 'DELETE'],
      default: 'PUT',
    },
  },
  variants: {
    treatment: {
      label: 'Explicit credentials: "include" and unsafe no-cors method',
      js: 'window.__applyOptions = true;',
    },
    control: {
      label: 'Default Request() options and safelisted no-cors GET',
      js: 'window.__applyOptions = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__applyOptions = true;',
  },
  observe: async (ctx) => {
    await ctx.settle();
    const unsafeMethod =
      typeof ctx.params.unsafeMethod === 'string' ? ctx.params.unsafeMethod : 'PUT';
    const runner = (
      ctx.win as unknown as {
        __run: (m: string) => {
          mode: string;
          credentials: string;
          noCorsMethodError: string;
        };
      }
    ).__run;
    return runner(unsafeMethod);
  },
  expect: {
    'include-and-put': {
      params: { unsafeMethod: 'PUT' },
      treatment: {
        mode: 'cors',
        credentials: 'include',
        noCorsMethodError: 'TypeError',
      },
      control: {
        mode: 'cors',
        credentials: 'same-origin',
        noCorsMethodError: 'none',
      },
    },
    'include-and-delete': {
      params: { unsafeMethod: 'DELETE' },
      treatment: {
        mode: 'cors',
        credentials: 'include',
        noCorsMethodError: 'TypeError',
      },
      control: {
        mode: 'cors',
        credentials: 'same-origin',
        noCorsMethodError: 'none',
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
