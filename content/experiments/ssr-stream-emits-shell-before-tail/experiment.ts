import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'ssr-stream-emits-shell-before-tail',
  title: 'ReadableStream emits shell chunk before slow tail resolves',
  question:
    'Does a streaming ReadableStream yield chunk 0 before a deferred tail chunk resolves?',
  kind: 'fixture',
  fixture: {
    html: '<div id="stream-out"></div>',
    css: 'body { margin: 0; font-family: sans-serif; }',
    js: `
window.__run = async (chunkCount) => {
  const out = document.getElementById('stream-out');
  let tailResolved = false;
  let resolveTail;
  const tailReady = new Promise((r) => {
    resolveTail = r;
  });

  const stream = new ReadableStream({
    async start(controller) {
      if (window.__flushShellEarly) {
        controller.enqueue('<header id="shell">Shell</header>');
        await tailReady;
        for (let i = 1; i < chunkCount; i++) {
          controller.enqueue('<section class="tail">Chunk ' + i + '</section>');
        }
        controller.close();
      } else {
        await tailReady;
        controller.enqueue('<header id="shell">Shell</header>');
        for (let i = 1; i < chunkCount; i++) {
          controller.enqueue('<section class="tail">Chunk ' + i + '</section>');
        }
        controller.close();
      }
    },
  });

  const reader = stream.getReader();
  const firstRead = reader.read();

  const race = await Promise.race([
    firstRead.then((res) => ({
      firstChunkBeforeTail: !tailResolved,
      firstValue: res.value,
    })),
    new Promise((r) =>
      setTimeout(() => r({ firstChunkBeforeTail: false, firstValue: null }), 20)
    ),
  ]);

  tailResolved = true;
  resolveTail();

  const chunks = [];
  if (race.firstValue !== null) {
    chunks.push(race.firstValue);
  } else {
    const firstAfter = await firstRead;
    if (!firstAfter.done) chunks.push(firstAfter.value);
  }

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
  }

  out.innerHTML = chunks.join('');
  return {
    firstChunkBeforeTail: race.firstChunkBeforeTail,
    totalChunks: chunks.length,
    shellFirst: out.firstElementChild?.id === 'shell',
  };
};
`,
  },
  params: {
    chunkCount: {
      kind: 'range',
      label: 'Chunk Count',
      min: 2,
      max: 4,
      step: 2,
      default: 2,
    },
  },
  variants: {
    treatment: {
      label: 'Enqueue shell chunk before awaiting slow tail',
      js: 'window.__flushShellEarly = true;',
    },
    control: {
      label: 'Buffer all chunks until slowest tail resolves',
      js: 'window.__flushShellEarly = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__flushShellEarly = true;',
  },
  observe: async (ctx) => {
    const chunkCount = typeof ctx.params.chunkCount === 'number' ? ctx.params.chunkCount : 2;
    const runner = (
      ctx.win as unknown as {
        __run: (n: number) => Promise<{
          firstChunkBeforeTail: boolean;
          totalChunks: number;
          shellFirst: boolean;
        }>;
      }
    ).__run;
    return await runner(chunkCount);
  },
  expect: {
    'chunks-2': {
      params: { chunkCount: 2 },
      treatment: {
        firstChunkBeforeTail: true,
        totalChunks: 2,
        shellFirst: true,
      },
      control: {
        firstChunkBeforeTail: false,
        totalChunks: 2,
        shellFirst: true,
      },
    },
    'chunks-4': {
      params: { chunkCount: 4 },
      treatment: {
        firstChunkBeforeTail: true,
        totalChunks: 4,
        shellFirst: true,
      },
      control: {
        firstChunkBeforeTail: false,
        totalChunks: 4,
        shellFirst: true,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
