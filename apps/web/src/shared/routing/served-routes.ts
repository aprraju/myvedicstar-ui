/**
 * Server-side route knowledge for the deployed web content.
 *
 * Two consumers derive from this one table, so the edge and the SPA can never disagree about what exists:
 * - the deployment renders `404.html` from it (Azure Static Web Apps serves that file with HTTP 404 for any path the
 *   SPA router does not own — see static-web-app-config.ts),
 * - the tests assert every route the SPA registers is treated as known here.
 *
 * No visual values live in this module: the 404 document carries its styles in
 * `apps/web/src/styles/not-found.css`, which the build hashes into `/assets/`.
 */

/** Path for the pre-rendered not-found document served with HTTP 404. */
export const NOT_FOUND_FILE = '404.html';

/** Pages that explain the Panchang, each with its text in `src/content/learn/<file>`. */
export const LEARN_PAGES = {
  '/learn': 'index.md',
  '/learn/tithi': 'tithi.md',
  '/learn/nakshatra': 'nakshatra.md',
  '/learn/ekadashi': 'ekadashi.md',
  '/learn/panchang-dates-usa-india': 'panchang-dates-usa-india.md',
  '/learn/rahu-kalam': 'rahu-kalam.md',
  '/learn/yamagandam': 'yamagandam.md',
  '/learn/gulika-kalam': 'gulika-kalam.md',
  '/learn/varjyam': 'varjyam.md',
  '/learn/abhijit-muhurat': 'abhijit-muhurat.md',
  '/learn/choghadiya': 'choghadiya.md',
  '/muhurat': 'muhurat.md',
  '/free-kundali': 'free-kundali.md',
} as const;

export type LearnPath = keyof typeof LEARN_PAGES;
export const LEARN_PATHS = Object.keys(LEARN_PAGES) as LearnPath[];

/** The cities with a public page of their own; the same ones as in `features/home/cities.ts`. */
export const CITY_NAMES = {
  'new-york': 'New York',
  dallas: 'Dallas',
  denver: 'Denver',
  'los-angeles': 'Los Angeles',
  hyderabad: 'Hyderabad',
  bengaluru: 'Bengaluru',
  chennai: 'Chennai',
  mumbai: 'Mumbai',
} as const;
export const CITY_IDS = Object.keys(CITY_NAMES) as (keyof typeof CITY_NAMES)[];
/** Not under `/panchang`: browsers and search engines may remember the redirect of the pages that were there. */
export const cityPath = <T extends string>(id: T) => `/panchang-today/${id}` as const;
export const CITY_PATHS = CITY_IDS.map(cityPath);

/** The public content pages — the only pages search engines may index. */
export const PUBLIC_PAGE_PATHS = [
  '/',
  '/about',
  '/how-it-works',
  '/contact',
  '/help',
  '/privacy',
  '/terms',
  '/disclaimer',
  '/cookies',
  '/accessibility',
  ...LEARN_PATHS,
  ...CITY_PATHS,
] as const;

/** Routes the SPA owns that are gated behind sign-in. They are known paths, never a 404. */
export const GATED_PATHS = [
  '/calendar',
  '/festivals',
  '/good-time',
  '/settings',
  '/profile',
  '/kundali',
] as const;

/** Gated routes that also match a deeper path, e.g. `/calendar/2026-11-15`. */
export const GATED_PATH_PREFIXES = ['/calendar/'] as const;

/** Non-page routes the SPA owns: the identity callback and the signed-in alias for Home. */
export const APP_ONLY_PATHS = [
  '/auth/callback',
  '/dashboard',
  '/today',
  '/profiles',
  '/astro-profiles',
] as const;

const withoutTrailingSlash = (path: string): string => (path.length > 1 ? path.replace(/\/+$/, '') : path);

/**
 * True when the SPA router owns `pathname`. Everything else is a genuine 404.
 * Query strings and fragments are not part of the path and must be stripped by the caller.
 */
export function isAppPath(pathname: string): boolean {
  const path = withoutTrailingSlash(pathname);
  const known: readonly string[] = [...PUBLIC_PAGE_PATHS, ...GATED_PATHS, ...APP_ONLY_PATHS];
  if (known.includes(path)) return true;
  return GATED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix) && path.length > prefix.length);
}
