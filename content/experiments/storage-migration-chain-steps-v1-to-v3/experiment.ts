import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'storage-migration-chain-steps-v1-to-v3',
  title: 'Sequential oldVersion migration chain upgrades v1 to v3',
  question:
    'Does an oldVersion-gated migration chain upgrade v1 and v2 payloads cleanly to v3 while a single-version branch corrupts v1 records?',
  kind: 'fixture',
  fixture: {
    html: '<div id="migration"><span id="version"></span><span id="status"></span></div>',
    css: 'body { margin: 0; font-family: sans-serif; } #migration { display: flex; gap: 8px; }',
    js: `
window.__run = (fromVersion) => {
  const versionEl = document.getElementById('version');
  const statusEl = document.getElementById('status');
  const seedByVersion = {
    1: '{"id":"d1","text":"draft"}',
    2: '{"id":"d1","title":"draft","body":"draft"}',
  };

  let record = JSON.parse(seedByVersion[fromVersion]);
  let schemaVersion = fromVersion;

  if (window.__useSequentialChain) {
    if (schemaVersion < 2) {
      record.title = record.text;
      record.body = record.text;
      delete record.text;
      schemaVersion = 2;
    }
    if (schemaVersion < 3) {
      record.tags = [];
      schemaVersion = 3;
    }
  } else {
    if (schemaVersion === 2) {
      record.tags = [];
      schemaVersion = 3;
    }
  }

  record.schemaVersion = schemaVersion;
  const hasBody = typeof record.body === 'string';
  const hasTags = Array.isArray(record.tags);
  const legacyTextDropped = record.text === undefined;
  const validV3 = schemaVersion === 3 && hasBody && hasTags && legacyTextDropped;

  versionEl.textContent = 'v' + String(schemaVersion);
  statusEl.textContent = validV3 ? 'migrated-v3' : 'broken-shape';

  return {
    finalVersion: schemaVersion,
    hasBody,
    hasTags,
    legacyTextDropped,
    validV3,
  };
};
`,
  },
  params: {
    fromVersion: {
      kind: 'range',
      label: 'Starting Schema Version',
      min: 1,
      max: 2,
      step: 1,
      default: 1,
    },
  },
  variants: {
    treatment: {
      label: 'Run every step where oldVersion < target step',
      js: 'window.__useSequentialChain = true;',
    },
    control: {
      label: 'Only migrate when oldVersion === 2',
      js: 'window.__useSequentialChain = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__useSequentialChain = true;',
  },
  observe: async (ctx) => {
    const fromVersion = typeof ctx.params.fromVersion === 'number' ? ctx.params.fromVersion : 1;
    const runner = (
      ctx.win as unknown as {
        __run: (v: number) => {
          finalVersion: number;
          hasBody: boolean;
          hasTags: boolean;
          legacyTextDropped: boolean;
          validV3: boolean;
        };
      }
    ).__run;
    return runner(fromVersion);
  },
  expect: {
    'from-v1': {
      params: { fromVersion: 1 },
      treatment: {
        finalVersion: 3,
        hasBody: true,
        hasTags: true,
        legacyTextDropped: true,
        validV3: true,
      },
      control: {
        finalVersion: 1,
        hasBody: false,
        hasTags: false,
        legacyTextDropped: false,
        validV3: false,
      },
    },
    'from-v2': {
      params: { fromVersion: 2 },
      treatment: {
        finalVersion: 3,
        hasBody: true,
        hasTags: true,
        legacyTextDropped: true,
        validV3: true,
      },
      control: {
        finalVersion: 3,
        hasBody: true,
        hasTags: true,
        legacyTextDropped: true,
        validV3: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
