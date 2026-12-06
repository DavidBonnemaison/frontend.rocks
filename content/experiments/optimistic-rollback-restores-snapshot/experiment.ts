import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'optimistic-rollback-restores-snapshot',
  title: 'Optimistic rollback restores snapshot when mutation rejects',
  question:
    'Does restoring a structuredClone snapshot in catch revert the DOM count on rejection while omitting rollback leaves stale state?',
  kind: 'fixture',
  fixture: {
    html: '<div id="post"><span id="count"></span><span id="status">idle</span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #post { display: flex; gap: 8px; }',
    js: `
window.__run = async (initialLikes) => {
  const countEl = document.getElementById('count');
  const statusEl = document.getElementById('status');
  let state = { likes: initialLikes, liked: false };
  countEl.textContent = String(state.likes);
  statusEl.textContent = 'idle';

  const snapshot = structuredClone(state);
  state = { likes: snapshot.likes + 1, liked: true };
  countEl.textContent = String(state.likes);
  statusEl.textContent = 'pending';
  const optimisticDomLikes = Number(countEl.textContent);

  const failingMutation = Promise.reject(new Error('HTTP 500'));
  try {
    await failingMutation;
  } catch {
    if (window.__enableRollback) {
      state = snapshot;
      countEl.textContent = String(state.likes);
      statusEl.textContent = 'rolled-back';
    } else {
      statusEl.textContent = 'stale-optimistic';
    }
  }

  return {
    optimisticDomLikes,
    finalDomLikes: Number(countEl.textContent),
    finalLiked: state.liked,
    status: statusEl.textContent,
    snapshotPreserved: state.likes === initialLikes && state.liked === false,
  };
};
`,
  },
  params: {
    initialLikes: {
      kind: 'range',
      label: 'Initial Likes',
      min: 10,
      max: 50,
      step: 16,
      default: 10,
    },
  },
  variants: {
    treatment: {
      label: 'Snapshot via structuredClone and restore on catch',
      js: 'window.__enableRollback = true;',
    },
    control: {
      label: 'No rollback handler when mutation rejects',
      js: 'window.__enableRollback = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__enableRollback = true;',
  },
  observe: async (ctx) => {
    const initialLikes = typeof ctx.params.initialLikes === 'number' ? ctx.params.initialLikes : 10;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          optimisticDomLikes: number;
          finalDomLikes: number;
          finalLiked: boolean;
          status: string;
          snapshotPreserved: boolean;
        }>;
      }
    ).__run;
    return await runner(initialLikes);
  },
  expect: {
    'rollback-from-10': {
      params: { initialLikes: 10 },
      treatment: {
        optimisticDomLikes: 11,
        finalDomLikes: 10,
        finalLiked: false,
        status: 'rolled-back',
        snapshotPreserved: true,
      },
      control: {
        optimisticDomLikes: 11,
        finalDomLikes: 11,
        finalLiked: true,
        status: 'stale-optimistic',
        snapshotPreserved: false,
      },
    },
    'rollback-from-42': {
      params: { initialLikes: 42 },
      treatment: {
        optimisticDomLikes: 43,
        finalDomLikes: 42,
        finalLiked: false,
        status: 'rolled-back',
        snapshotPreserved: true,
      },
      control: {
        optimisticDomLikes: 43,
        finalDomLikes: 43,
        finalLiked: true,
        status: 'stale-optimistic',
        snapshotPreserved: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
