import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'concurrent-stale-transition-aborted-on-newer-input',
  title: 'Monotonic lane version aborts superseded transition on newer input',
  question:
    'Does tagging a yielding transition with a monotonic version abort stale work on newer input while unguarded resumption overwrites it?',
  kind: 'fixture',
  fixture: {
    html: '<div id="view"><span id="committed">idle</span><span id="aborted">0</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #view { display: flex; gap: 8px; }',
    js: `
window.__run = (chunks) => {
  const committedEl = document.getElementById('committed');
  const abortedEl = document.getElementById('aborted');
  committedEl.textContent = 'idle';
  abortedEl.textContent = '0';

  let latestVersion = 0;
  let abortedCount = 0;
  let staleChunksProcessed = 0;
  const commits = [];

  function yieldMessageChannel() {
    return new Promise((resolve) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => {
        ch.port1.onmessage = null;
        ch.port1.close();
        ch.port2.close();
        resolve();
      };
      ch.port2.postMessage(null);
    });
  }

  async function runLowTransition(query) {
    const version = ++latestVersion;
    staleChunksProcessed = 1;
    await yieldMessageChannel();

    if (window.__checkVersion && version !== latestVersion) {
      abortedCount += 1;
      abortedEl.textContent = String(abortedCount);
      return { aborted: true };
    }

    for (let i = 2; i <= chunks; i += 1) {
      await yieldMessageChannel();
      staleChunksProcessed = i;
    }

    committedEl.textContent = query;
    commits.push(query);
    return { aborted: false };
  }

  function commitUrgentInput(query) {
    ++latestVersion;
    committedEl.textContent = query;
    commits.push(query);
  }

  return (async () => {
    const stalePass = runLowTransition('old-query');
    commitUrgentInput('new-query');
    const result = await stalePass;
    return {
      finalDomCommitted: committedEl.textContent,
      abortedCount,
      staleChunksProcessed,
      commits,
      staleAborted: result.aborted,
    };
  })();
};
`,
  },
  params: {
    chunks: {
      kind: 'range',
      label: 'Transition Chunks',
      min: 3,
      max: 5,
      step: 2,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Abort yielded transition when version no longer matches latest',
      js: 'window.__checkVersion = true;',
    },
    control: {
      label: 'Resume and commit yielded transition without version check',
      js: 'window.__checkVersion = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__checkVersion = true;',
  },
  observe: async (ctx) => {
    const chunks = typeof ctx.params.chunks === 'number' ? ctx.params.chunks : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          finalDomCommitted: string;
          abortedCount: number;
          staleChunksProcessed: number;
          commits: string[];
          staleAborted: boolean;
        }>;
      }
    ).__run;
    return await runner(chunks);
  },
  expect: {
    'transition-chunks-3': {
      params: { chunks: 3 },
      treatment: {
        finalDomCommitted: 'new-query',
        abortedCount: 1,
        staleChunksProcessed: 1,
        commits: ['new-query'],
        staleAborted: true,
      },
      control: {
        finalDomCommitted: 'old-query',
        abortedCount: 0,
        staleChunksProcessed: 3,
        commits: ['new-query', 'old-query'],
        staleAborted: false,
      },
    },
    'transition-chunks-5': {
      params: { chunks: 5 },
      treatment: {
        finalDomCommitted: 'new-query',
        abortedCount: 1,
        staleChunksProcessed: 1,
        commits: ['new-query'],
        staleAborted: true,
      },
      control: {
        finalDomCommitted: 'old-query',
        abortedCount: 0,
        staleChunksProcessed: 5,
        commits: ['new-query', 'old-query'],
        staleAborted: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
