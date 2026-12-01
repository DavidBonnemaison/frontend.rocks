export type NavAvailability = 'always' | 'deep-dives' | 'paste-your-bug' | 'changelog' | 'interop';

export interface NavLink {
  href: string;
  title: string;
  description: string;
  availability: NavAvailability;
}

export interface NavSection {
  id: 'learn' | 'debug' | 'platform';
  label: string;
  hubHref: string;
  links: NavLink[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'learn',
    label: 'Learn',
    hubHref: '/concepts/',
    links: [
      {
        href: '/concepts/',
        title: 'Concepts',
        description: 'Every mechanism, sorted by domain.',
        availability: 'always',
      },
      {
        href: '/paths/',
        title: 'Paths',
        description: 'Guided sequences, from first principles to production.',
        availability: 'always',
      },
      {
        href: '/map/',
        title: 'Map',
        description: 'How every concept connects.',
        availability: 'always',
      },
      {
        href: '/deep-dives/',
        title: 'Deep Dives',
        description: 'Long reads built from proven claims.',
        availability: 'deep-dives',
      },
    ],
  },
  {
    id: 'debug',
    label: 'Debug',
    hubHref: '/debug/',
    links: [
      {
        href: '/debug/#paste',
        title: 'Paste your bug',
        description: 'Paste an error, get the mechanism.',
        availability: 'paste-your-bug',
      },
      {
        href: '/symptoms/',
        title: 'Symptoms',
        description: 'Start from the error you see.',
        availability: 'always',
      },
      {
        href: '/autopsies/',
        title: 'Autopsies',
        description: 'Production incidents, reconstructed.',
        availability: 'always',
      },
      {
        href: '/diagnose/',
        title: 'Trace analyzer',
        description: 'Drop a Performance trace or a HAR file.',
        availability: 'always',
      },
    ],
  },
  {
    id: 'platform',
    label: 'Platform',
    hubHref: '/platform/',
    links: [
      {
        href: '/vs/',
        title: 'Compare',
        description: 'Native primitive versus the old workaround.',
        availability: 'always',
      },
      {
        href: '/platform/baseline/',
        title: 'Baseline',
        description: 'What shipped, and where.',
        availability: 'always',
      },
      {
        href: '/changelog/',
        title: 'Changelog',
        description: 'Behavior changes caught by the nightly run.',
        availability: 'changelog',
      },
      {
        href: '/interop-gaps/',
        title: 'Interop gaps',
        description: 'Where the three engines disagree.',
        availability: 'interop',
      },
    ],
  },
];
