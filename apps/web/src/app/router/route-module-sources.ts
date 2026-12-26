import { routes } from '../../shared/routing/paths';
import { CITY_PATHS, LEARN_PATHS } from '../../shared/routing/served-routes';

/**
 * Which lazily loaded page modules each URL needs, as data: the source file of each module (relative to apps/web) and
 * the matcher. Pure, with no imports beyond the route paths, so both the app (`route-modules.ts`,
 * `early-route-request.ts`) and the build (vite.config.ts: the page-chunk preload script) can use it.
 */
export const ROUTE_MODULE_SOURCES = {
  auth: 'src/features/auth/index.ts',
  home: 'src/features/home/index.ts',
  content: 'src/features/content/index.ts',
  contact: 'src/features/contact/index.ts',
  calendar: 'src/features/calendar/index.ts',
  kundali: 'src/features/kundali/index.ts',
  settings: 'src/features/settings/SettingsPage.tsx',
  profile: 'src/features/profile/ProfilePage.tsx',
  vedicProfiles: 'src/features/vedic-profiles/index.ts',
  festivals: 'src/features/festivals/index.ts',
  goodTime: 'src/features/good-time/index.ts',
} as const;

export type RouteModule = keyof typeof ROUTE_MODULE_SOURCES;

const CONTENT_PATHS: readonly string[] = [
  routes.about,
  routes.howItWorks,
  routes.privacy,
  routes.terms,
  routes.disclaimer,
  routes.cookies,
  routes.accessibility,
  routes.help,
  ...LEARN_PATHS,
];

/** Sign-in-gated pages: the page module and the auth feature (ProtectedRoute). */
const PROTECTED: Readonly<Record<string, RouteModule>> = {
  [routes.calendar]: 'calendar',
  // The old Today page redirects to the Panchang calendar.
  [routes.dashboard]: 'calendar',
  [routes.kundali]: 'kundali',
  [routes.settings]: 'settings',
  [routes.profile]: 'profile',
  [routes.astroProfiles]: 'vedicProfiles',
  [routes.festivals]: 'festivals',
  [routes.goodTime]: 'goodTime',
};

/** The page modules the router will load for `pathname` (no trailing slash handling beyond one). */
export function routeModulesFor(pathname: string): RouteModule[] {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === routes.home || (CITY_PATHS as readonly string[]).includes(path)) return ['home'];
  if (path === routes.contact) return ['contact'];
  if (path === routes.authCallback) return ['auth'];
  if (CONTENT_PATHS.includes(path)) return ['content'];
  const gated = PROTECTED[path] ?? (path.startsWith(`${routes.calendar}/`) ? 'calendar' : undefined);
  return gated ? ['auth', gated] : [];
}
