import { DEFAULT_VIEW, type KundaliViewId } from '../navigation/kundaliViews';

/**
 * The phone layout's bottom tabs, and which tab each Kundali page belongs to. The page is still the `view` in the URL
 * (the source of truth, so every deep link keeps working on a phone); a tab is only a group of pages. A tab opens its
 * first page, and More opens a list of the rest (`view=more`, a phone-only page: elsewhere it resolves to the overview
 * like any unknown view).
 */
export const mobileTabIds = ['chart', 'basic', 'dasha', 'divisional', 'more'] as const;
export type MobileTabId = (typeof mobileTabIds)[number];

/** The phone-only page listing the pages under More. */
export const MORE_VIEW = 'more';
export type MobileViewId = KundaliViewId | typeof MORE_VIEW;

const TAB_OF_VIEW: Record<KundaliViewId, MobileTabId> = {
  overview: 'chart',
  charts: 'chart',
  basic: 'basic',
  dashas: 'dasha',
  divisional: 'divisional',
  planets: 'more',
  strength: 'more',
  ashtakavarga: 'more',
  kp: 'more',
  jaimini: 'more',
  yogas: 'more',
  transits: 'more',
  readings: 'more',
  reports: 'more',
};

export const tabOfView = (view: MobileViewId): MobileTabId =>
  view === MORE_VIEW ? 'more' : TAB_OF_VIEW[view];

/** On a tablet the first tab is the overview, so Charts is a page of its own under More. */
export const tabOfTabletView = (view: MobileViewId): MobileTabId =>
  view === 'charts' ? 'more' : tabOfView(view);

/** The page a tab opens. */
export const VIEW_OF_TAB: Record<MobileTabId, MobileViewId> = {
  chart: DEFAULT_VIEW,
  basic: 'basic',
  dasha: 'dashas',
  divisional: 'divisional',
  more: MORE_VIEW,
};

/** The pages listed under More, in menu order. */
export const moreViews: readonly KundaliViewId[] = [
  'planets',
  'strength',
  'ashtakavarga',
  'transits',
  'kp',
  'jaimini',
  'yogas',
  'readings',
  'reports',
];

/** The pages listed under More on a tablet. */
export const tabletMoreViews: readonly KundaliViewId[] = ['charts', ...moreViews];
