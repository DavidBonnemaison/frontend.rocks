export const DOMAIN_VALUES = [
  'rendering-pipeline',
  'css-layout',
  'js-runtime',
  'dom-events',
  'network-perf',
  'state-architecture',
  'software-architecture',
  'web-apis',
  'security-a11y',
  'framework-internals',
  'testing-verification',
] as const;

export type Domain = (typeof DOMAIN_VALUES)[number];

export const FAILURE_MODE_VALUES = [
  'silent-data-corruption',
  'main-thread-freeze',
  'memory-exhaustion',
  'cascading-latency',
  'hydration-desync',
  'false-positive-ci',
] as const;

export type FailureMode = (typeof FAILURE_MODE_VALUES)[number];
