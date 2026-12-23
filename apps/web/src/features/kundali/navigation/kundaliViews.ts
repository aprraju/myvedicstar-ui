/**
 * The Kundali sub-navigation: which pages the Kundali route has, in menu order, and how a page is named in the URL.
 *
 * The view is presentation state carried in the URL (`/kundali?profile=<id>&view=dashas`) so every page is
 * deep-linkable and a reload keeps the page being read. It never reaches the API: the sections a view shows fetch
 * exactly what they fetch on the long page.
 *
 * Adding a page: add its id here (in menu order), its label to the `kundali.nav.view` catalog, and its content to
 * `KUNDALI_VIEW_CONTENT` in KundaliViewContent.tsx. An id without content is not listed in the menu and resolves to
 * the default view, so a page can be reserved here before it is built without ever showing an empty page.
 */
export const kundaliViewIds = [
  'overview',
  'basic',
  'charts',
  'divisional',
  'planets',
  'strength',
  'ashtakavarga',
  'dashas',
  'transits',
  'kp',
  'jaimini',
  'yogas',
  'readings',
  'reports',
] as const;

export type KundaliViewId = (typeof kundaliViewIds)[number];

/** Query parameter carrying the Kundali page being read. */
export const VIEW_PARAM = 'view';

/** The page a link without a (known) view opens on. */
export const DEFAULT_VIEW: KundaliViewId = 'overview';

/** Views that were retired, and the page an old link to one now opens. */
const RETIRED_VIEWS: Readonly<Record<string, KundaliViewId>> = {
  // The single long page was replaced by the PDF reports, which hold every section in one document.
  all: 'reports',
};

/** Narrows a URL value to a view that exists and has content; anything else is the default view. */
export function resolveView(raw: string | null, available: readonly KundaliViewId[]): KundaliViewId {
  const wanted = (raw !== null && Object.hasOwn(RETIRED_VIEWS, raw) ? RETIRED_VIEWS[raw] : raw) ?? null;
  return available.find((id) => id === wanted) ?? DEFAULT_VIEW;
}
