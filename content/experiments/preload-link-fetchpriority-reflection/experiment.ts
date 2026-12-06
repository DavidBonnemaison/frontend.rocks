import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'preload-link-fetchpriority-reflection',
  title: 'fetchpriority reflection on img and link elements with preconnect support',
  question: 'Do img.fetchPriority and link.fetchPriority reflect "high" and "low" while falling back to "auto" for invalid keywords, and does relList.supports("preconnect") return true?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stage"></div>',
    js: `
window.__probePriority = (priority) => {
  const img = document.createElement('img');
  const link = document.createElement('link');
  link.rel = 'preconnect';
  if (window.__applyValidPriority) {
    img.setAttribute('fetchpriority', priority);
    link.setAttribute('fetchpriority', priority);
  } else {
    img.setAttribute('fetchpriority', 'urgent');
    link.setAttribute('fetchpriority', 'urgent');
  }
  return {
    imgFetchPriority: img.fetchPriority,
    linkFetchPriority: link.fetchPriority,
    imgAttr: img.getAttribute('fetchpriority'),
    preconnectSupported: link.relList.supports('preconnect'),
  };
};
`,
  },
  params: {
    priority: {
      kind: 'select',
      label: 'fetchpriority keyword',
      options: ['high', 'low'],
      default: 'high',
    },
  },
  variants: {
    treatment: {
      label: 'Valid fetchpriority keyword ("high" or "low")',
      js: 'window.__applyValidPriority = true;',
    },
    control: {
      label: 'Invalid fetchpriority keyword falls back to "auto"',
      js: 'window.__applyValidPriority = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__applyValidPriority = true;',
  },
  observe: (ctx) => {
    const priority = typeof ctx.params.priority === 'string' ? ctx.params.priority : 'high';
    const probe = (
      ctx.win as unknown as {
        __probePriority: (value: string) => {
          imgFetchPriority: string;
          linkFetchPriority: string;
          imgAttr: string | null;
          preconnectSupported: boolean;
        };
      }
    ).__probePriority;
    return probe(priority);
  },
  expect: {
    'priority-high': {
      params: { priority: 'high' },
      treatment: {
        imgFetchPriority: 'high',
        linkFetchPriority: 'high',
        imgAttr: 'high',
        preconnectSupported: true,
      },
      control: {
        imgFetchPriority: 'auto',
        linkFetchPriority: 'auto',
        imgAttr: 'urgent',
        preconnectSupported: true,
      },
    },
    'priority-low': {
      params: { priority: 'low' },
      treatment: {
        imgFetchPriority: 'low',
        linkFetchPriority: 'low',
        imgAttr: 'low',
        preconnectSupported: true,
      },
      control: {
        imgFetchPriority: 'auto',
        linkFetchPriority: 'auto',
        imgAttr: 'urgent',
        preconnectSupported: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
