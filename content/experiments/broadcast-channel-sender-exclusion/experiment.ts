import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'broadcast-channel-sender-exclusion',
  title: 'BroadcastChannel excludes sender and delivers to open peer instances',
  question:
    'Does postMessage on a BroadcastChannel deliver to other open instances on the same channel while excluding the sending instance?',
  kind: 'fixture',
  host: 'origin',
  fixture: {
    html: `<div id="status">ready</div>`,
    js: `
window.__runBroadcast = async () => {
  const ch1 = new BroadcastChannel('demo-bus');
  const ch2 = new BroadcastChannel('demo-bus');
  let ch1Fires = 0;
  let ch2Fires = 0;
  let receivedData = null;
  ch1.onmessage = () => { ch1Fires += 1; };
  ch2.onmessage = (event) => {
    ch2Fires += 1;
    receivedData = event.data;
  };
  /*@variant*/
  ch1.postMessage({ hello: 'world' });
  await new Promise((r) => setTimeout(r, 40));
  ch1.close();
  ch2.close();
  return { ch1Fires, ch2Fires, receivedData };
};`,
  },
  variants: {
    treatment: {
      label: 'Keep peer BroadcastChannel open during postMessage',
      js: `if (false && true) { ch2.close(); }`,
    },
    control: {
      label: 'Close peer BroadcastChannel before postMessage',
      js: `ch2.close();`,
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'false && ',
  },
  observe: async (ctx) => {
    const runner = (
      ctx.win as unknown as {
        __runBroadcast: () => Promise<{
          ch1Fires: number;
          ch2Fires: number;
          receivedData: { hello: string } | null;
        }>;
      }
    ).__runBroadcast;
    return await runner();
  },
  expect: {
    'broadcast-sender-exclusion': {
      treatment: {
        ch1Fires: 0,
        ch2Fires: 1,
        receivedData: { hello: 'world' },
      },
      control: {
        ch1Fires: 0,
        ch2Fires: 0,
        receivedData: null,
      },
    },
  },
  viewport: { width: 640, height: 240 },
});
