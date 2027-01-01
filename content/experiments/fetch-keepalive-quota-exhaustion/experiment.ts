import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'fetch-keepalive-quota-exhaustion',
  title: 'Keepalive fetch quota limit of 64 KiB throws TypeError on overflow',
  question: 'Does exceeding 64 KiB of in-flight keepalive request bodies synchronously or immediately reject subsequent fetch calls?',
  kind: 'measured',
  host: 'origin',
  fixture: {
    html: '<div id="status">Testing keepalive quota...</div>',
    css: '#status { font-family: monospace; padding: 12px; }',
    js: `
window.__testKeepalive = async () => {
  /*@variant*/
};
`,
  },
  variants: {
    treatment: {
      label: 'Exceed 64 KiB keepalive quota (4 x 20 KiB)',
      js: `
const payload = 'x'.repeat(20 * 1024);
let rejectedCount = 0;
const fetches = [];
for (let i = 0; i < 4; i++) {
  try {
    const p = fetch('/dummy-endpoint', {
      method: 'POST',
      body: payload,
      keepalive: true,
    }).catch((err) => {
      rejectedCount++;
      return null;
    });
    fetches.push(p);
  } catch (err) {
    rejectedCount++;
  }
}
await Promise.all(fetches);
return rejectedCount;`,
    },
    control: {
      label: 'Stay under 64 KiB keepalive quota (2 x 20 KiB)',
      js: `
const payload = 'x'.repeat(20 * 1024);
let rejectedCount = 0;
const fetches = [];
for (let i = 0; i < 2; i++) {
  try {
    const p = fetch('/dummy-endpoint', {
      method: 'POST',
      body: payload,
      keepalive: true,
    }).catch((err) => {
      rejectedCount++;
      return null;
    });
    fetches.push(p);
  } catch (err) {
    rejectedCount++;
  }
}
await Promise.all(fetches);
return rejectedCount;`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'keepalive: true,',
  },
  measured: {
    repeat: 15,
    metric: 'rejections',
    minRatio: 1.5,
  },
  observe: async (ctx) => {
    await ctx.settle();
    const testFn = (ctx.win as unknown as { __testKeepalive: () => Promise<number> }).__testKeepalive;
    const rejections = await testFn();
    return rejections;
  },
  expect: {
    'keepalive-quota-exceeded': { treatment: null, control: null },
  },
  viewport: { width: 640, height: 320 },
});
