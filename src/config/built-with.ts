export interface BuiltWithEntry {
  id: string;
  label: string;
  conceptId: string;
  bcdKey: string;
  usedFor: string;
  howToCheck: string;
}

export const BUILT_WITH: BuiltWithEntry[] = [
  {
    id: 'cascade-layers',
    label: 'Cascade layers',
    conceptId: 'css-cascade-layers',
    bcdKey: 'css.at-rules.layer',
    usedFor:
      'Every stylesheet on this site lives in one of seven layers, so component styles always beat legacy rules.',
    howToCheck: 'DevTools → Elements → Styles: each rule shows its @layer name.',
  },
  {
    id: 'container-queries',
    label: 'Container queries',
    conceptId: 'css-container-queries',
    bcdKey: 'css.at-rules.container',
    usedFor:
      'Concept cards switch from stacked to a two-column layout based on their own inline size.',
    howToCheck:
      'DevTools → Elements: inspect .ui-card and look for the container badge and @container rules.',
  },
  {
    id: 'css-has',
    label: ':has()',
    conceptId: 'css-has-selector',
    bcdKey: 'css.selectors.has',
    usedFor:
      'Hovering or focusing a claim marker highlights the proven sentences inside its parent paragraph without JavaScript.',
    howToCheck:
      'DevTools → Elements → Styles: inspect a paragraph with a claim marker and look for :has(> .claim-marker:is(:hover, :focus-visible)).',
  },
  {
    id: 'popover-api',
    label: 'Popover API',
    conceptId: 'popover-api-light-dismiss',
    bcdKey: 'html.global_attributes.popover',
    usedFor:
      'Navigation menus and claim receipt popovers use popover="auto" for native light-dismiss and top-layer stacking.',
    howToCheck:
      'DevTools → Elements: open a header menu and inspect the [popover="auto"] element in the #top-layer tree.',
  },
  {
    id: 'anchor-positioning',
    label: 'Anchor positioning',
    conceptId: 'css-anchor-positioning',
    bcdKey: 'css.properties.anchor-name',
    usedFor:
      'Header menus and claim popovers tether to their trigger button via anchor-name and position-area, with a fixed fallback.',
    howToCheck:
      'DevTools → Elements → Styles: inspect .nav-menu-popover for position-anchor and position-area.',
  },
  {
    id: 'top-layer-dialog',
    label: 'Top layer & <dialog>',
    conceptId: 'native-dialog-element',
    bcdKey: 'html.elements.dialog',
    usedFor:
      'The command palette and mobile navigation drawer use native showModal() dialogs with zero z-index hacks.',
    howToCheck:
      'DevTools → Elements: press Ctrl+K or ⌘K and inspect the open <dialog> inside #top-layer.',
  },
  {
    id: 'inert',
    label: 'inert',
    conceptId: 'inert-attribute-focus',
    bcdKey: 'html.global_attributes.inert',
    usedFor:
      'Modal dialogs render the background document inert so keyboard focus stays trapped inside the active overlay.',
    howToCheck:
      'Open the command palette or mobile menu and press Tab repeatedly: focus never reaches background links.',
  },
  {
    id: 'view-transitions',
    label: 'View Transitions',
    conceptId: 'view-transitions-api',
    bcdKey: 'css.at-rules.view-transition',
    usedFor:
      'Page changes cross-fade, and a case file color block grows into the page header across document navigations.',
    howToCheck:
      'DevTools → Animations panel captures the ::view-transition pseudo-elements on navigation.',
  },
  {
    id: 'speculation-rules',
    label: 'Speculation Rules',
    conceptId: 'speculation-rules-prerender',
    bcdKey: 'html.elements.script.type.speculationrules',
    usedFor: 'Hovering an internal link for 200 ms prerenders the next document before click.',
    howToCheck: 'DevTools → Application → Speculative loads lists the prerendered URLs.',
  },
  {
    id: 'bfcache',
    label: 'bfcache',
    conceptId: 'bfcache-navigation',
    bcdKey: 'api.PageTransitionEvent.persisted',
    usedFor:
      'Pages avoid unload handlers and Cache-Control: no-store so Back and Forward navigations restore instantaneously.',
    howToCheck:
      'DevTools → Application → Back/forward cache: click Test back/forward cache on any listing page.',
  },
  {
    id: 'content-visibility',
    label: 'content-visibility',
    conceptId: 'content-visibility',
    bcdKey: 'css.properties.content-visibility',
    usedFor:
      'Long listing cards on the catalog, symptoms, and autopsies pages skip offscreen layout and paint with content-visibility: auto.',
    howToCheck:
      'DevTools → Elements → Styles: inspect an item inside .catalog on /concepts/ for content-visibility and contain-intrinsic-size.',
  },
  {
    id: 'scroll-driven-animations',
    label: 'Scroll-driven animations',
    conceptId: 'scroll-driven-animations',
    bcdKey: 'css.properties.animation-timeline',
    usedFor:
      'The article reading progress bar and header scroll rule animate directly from scroll(root block) with zero JavaScript.',
    howToCheck:
      'DevTools → Elements → Styles: inspect .reading-progress or .site-header for animation-timeline: scroll(root block).',
  },
  {
    id: 'scroll-snap',
    label: 'Scroll snap',
    conceptId: 'css-scroll-snap',
    bcdKey: 'css.properties.scroll-snap-type',
    usedFor:
      'On narrow viewports, the homepage pieces rail snaps cleanly to each case tile with scroll-snap-type: x mandatory.',
    howToCheck:
      'DevTools → Device Toolbar (390 px): inspect .home-pieces-rail and look for the scroll-snap badge.',
  },
  {
    id: 'fallback-font-metrics',
    label: 'Fallback font metrics',
    conceptId: 'font-loading-cls',
    bcdKey: 'css.at-rules.font-face.size-adjust',
    usedFor:
      'Self-hosted Newsreader and IBM Plex Mono ship metric-adjusted fallback @font-face rules to prevent layout shift on load.',
    howToCheck:
      'DevTools → Sources or Elements → Computed: inspect the generated fallback @font-face declarations for size-adjust.',
  },
  {
    id: 'dynamic-viewport-units',
    label: 'dvh units',
    conceptId: 'dynamic-viewport-units',
    bcdKey: 'css.types.length.viewport_percentage_units_dynamic',
    usedFor:
      'The concept map canvas and sticky article rail size against 100dvh so mobile browser chrome never clips them.',
    howToCheck:
      'DevTools → Elements → Styles: inspect .map-stage-row on /map/ or .article-rail on a concept page for 100dvh.',
  },
];
