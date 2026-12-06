import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'storage-schema-downgrade-rejected',
  title: 'Versioned envelope rejects payloads from newer schema',
  question:
    'Does checking schemaVersion <= appVersion reject loading newer payloads while unversioned parsing drops newer fields?',
  kind: 'fixture',
  fixture: {
    html: '<div id="envelope"><span id="status"></span><span id="fields"></span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #envelope { display: flex; gap: 8px; }',
    js: `
window.__run = (payloadVersion) => {
  const statusEl = document.getElementById('status');
  const fieldsEl = document.getElementById('fields');
  const appVersion = 2;
  const payloads = {
    2: '{"schemaVersion":2,"data":{"id":"d1","title":"Specs"}}',
    3: '{"schemaVersion":3,"data":{"id":"d1","title":"Specs","tags":["idb"],"rev":9}}',
    4: '{"schemaVersion":4,"data":{"id":"d1","title":"Specs","tags":["idb"],"rev":9,"owner":"alice"}}',
  };

  let storedRaw = payloads[payloadVersion];
  const envelope = JSON.parse(storedRaw);
  let rejected = false;
  let status = 'loaded';

  if (window.__rejectDowngrade && envelope.schemaVersion > appVersion) {
    rejected = true;
    status = 'rejected-downgrade';
  } else {
    const v2Record = {
      id: envelope.data.id,
      title: envelope.data.title,
    };
    storedRaw = JSON.stringify({ schemaVersion: appVersion, data: v2Record });
    status = envelope.schemaVersion > appVersion ? 'overwritten-downgrade' : 'loaded';
  }

  const persistedAfter = JSON.parse(storedRaw);
  const preservedNewerFields =
    payloadVersion === 3
      ? Array.isArray(persistedAfter.data.tags) && persistedAfter.data.rev === 9
      : payloadVersion === 4
        ? Array.isArray(persistedAfter.data.tags) && persistedAfter.data.owner === 'alice'
        : true;
  const storedJsonPreserved = storedRaw === payloads[payloadVersion];

  statusEl.textContent = status;
  fieldsEl.textContent = String(Object.keys(persistedAfter.data).length);

  return {
    rejected,
    status,
    preservedNewerFields,
    storedJsonPreserved,
  };
};
`,
  },
  params: {
    payloadVersion: {
      kind: 'range',
      label: 'Persisted Payload Version',
      min: 2,
      max: 4,
      step: 1,
      default: 3,
    },
  },
  variants: {
    treatment: {
      label: 'Reject payloads when schemaVersion > appVersion',
      js: 'window.__rejectDowngrade = true;',
    },
    control: {
      label: 'Parse without version guard and rewrite v2 shape',
      js: 'window.__rejectDowngrade = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__rejectDowngrade = true;',
  },
  observe: async (ctx) => {
    const payloadVersion =
      typeof ctx.params.payloadVersion === 'number' ? ctx.params.payloadVersion : 3;
    const runner = (
      ctx.win as unknown as {
        __run: (v: number) => {
          rejected: boolean;
          status: string;
          preservedNewerFields: boolean;
          storedJsonPreserved: boolean;
        };
      }
    ).__run;
    return runner(payloadVersion);
  },
  expect: {
    'payload-v3-on-app-v2': {
      params: { payloadVersion: 3 },
      treatment: {
        rejected: true,
        status: 'rejected-downgrade',
        preservedNewerFields: true,
        storedJsonPreserved: true,
      },
      control: {
        rejected: false,
        status: 'overwritten-downgrade',
        preservedNewerFields: false,
        storedJsonPreserved: false,
      },
    },
    'payload-v4-on-app-v2': {
      params: { payloadVersion: 4 },
      treatment: {
        rejected: true,
        status: 'rejected-downgrade',
        preservedNewerFields: true,
        storedJsonPreserved: true,
      },
      control: {
        rejected: false,
        status: 'overwritten-downgrade',
        preservedNewerFields: false,
        storedJsonPreserved: false,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
