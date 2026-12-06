import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'webcrypto-non-extractable-key-blocks-export',
  title: 'Non-extractable CryptoKey rejects exportKey with InvalidAccessError',
  question:
    'Does extractable: false reject exportKey with InvalidAccessError while allowing AES-GCM encryption?',
  kind: 'fixture',
  fixture: {
    html: '<div id="out"></div>',
    css: 'body { margin: 0; font-family: monospace; }',
    js: `
window.__run = async (keyBits) => {
  const outEl = document.getElementById('out');
  const extractable = !window.__blockExport;

  if (!window.crypto || !window.crypto.subtle) {
    const unavailable = {
      keyBits,
      extractable,
      exportStatus: 'unavailable-insecure-context',
      exportErrorName: 'none',
      exportedByteLength: 0,
      encryptSucceeded: false,
    };
    outEl.textContent = JSON.stringify(unavailable);
    return unavailable;
  }

  const key = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: keyBits },
    extractable,
    ['encrypt', 'decrypt']
  );

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode('auth-payload');
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext
  );
  const encryptSucceeded = ciphertext.byteLength === plaintext.byteLength + 16;

  let exportStatus = 'resolved';
  let exportErrorName = 'none';
  let exportedByteLength = 0;

  try {
    const raw = await window.crypto.subtle.exportKey('raw', key);
    exportedByteLength = raw.byteLength;
  } catch (err) {
    exportStatus = 'rejected';
    exportErrorName =
      err && typeof err === 'object' && 'name' in err ? String(err.name) : String(err);
  }

  const result = {
    keyBits,
    extractable: key.extractable,
    exportStatus,
    exportErrorName,
    exportedByteLength,
    encryptSucceeded,
  };
  outEl.textContent = JSON.stringify(result);
  return result;
};
`,
  },
  params: {
    keyBits: {
      kind: 'select',
      label: 'AES Key Size (bits)',
      options: ['128', '256'],
      default: '256',
    },
  },
  variants: {
    treatment: {
      label: 'Generate CryptoKey with extractable: false',
      js: 'window.__blockExport = true;',
    },
    control: {
      label: 'Generate CryptoKey with extractable: true',
      js: 'window.__blockExport = false;',
    },
  },
  mutation: {
    variant: 'treatment',
    remove: 'window.__blockExport = true;',
  },
  observe: async (ctx) => {
    const raw = typeof ctx.params.keyBits === 'string' ? ctx.params.keyBits : '256';
    const keyBits = Number(raw);
    const runner = (
      ctx.win as unknown as {
        __run: (bits: number) => Promise<{
          keyBits: number;
          extractable: boolean;
          exportStatus: string;
          exportErrorName: string;
          exportedByteLength: number;
          encryptSucceeded: boolean;
        }>;
      }
    ).__run;
    return await runner(keyBits);
  },
  expect: {
    'non-extractable-aes-128': {
      params: { keyBits: '128' },
      treatment: {
        keyBits: 128,
        extractable: false,
        exportStatus: 'rejected',
        exportErrorName: 'InvalidAccessError',
        exportedByteLength: 0,
        encryptSucceeded: true,
      },
      control: {
        keyBits: 128,
        extractable: true,
        exportStatus: 'resolved',
        exportErrorName: 'none',
        exportedByteLength: 16,
        encryptSucceeded: true,
      },
    },
    'non-extractable-aes-256': {
      params: { keyBits: '256' },
      treatment: {
        keyBits: 256,
        extractable: false,
        exportStatus: 'rejected',
        exportErrorName: 'InvalidAccessError',
        exportedByteLength: 0,
        encryptSucceeded: true,
      },
      control: {
        keyBits: 256,
        extractable: true,
        exportStatus: 'resolved',
        exportErrorName: 'none',
        exportedByteLength: 32,
        encryptSucceeded: true,
      },
    },
  },
  viewport: { width: 800, height: 600 },
});
