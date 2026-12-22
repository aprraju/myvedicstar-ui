import { routes } from '../../shared/routing/paths';

/**
 * The lazily loaded page modules, one loader each. The router (router.tsx) loads pages only through these, and
 * `early-route-request.ts` calls the same loaders for the current URL as soon as the entry script starts running, so a
 * page refresh downloads its page chunk alongside the entry instead of after the runtime config, the identity client
 * and the first render. A module is fetched once: the router's later call resolves to the same module.
 *
 * Kept free of other imports (paths only): it is evaluated before the rest of the app.
 */
export const routeModules = {
  auth: () => import('../../features/auth'),
  home: () => import('../../features/home'),
  content: () => import('../../features/content'),
  contact: () => import('../../features/contact'),
  calendar: () => import('../../features/calendar'),
  kundali: () => import('../../features/kundali'),
  settings: () => import('../../features/settings/SettingsPage'),
  profile: () => import('../../features/profile/ProfilePage'),
  vedicProfiles: () => import('../../features/vedic-profiles'),
  festivals: () => import('../../features/festivals'),
  goodTime: () => import('../../features/good-time'),
} as const;

export type RouteModule = keyof typeof routeModules;

const CONTENT_PATHS: readonly string[] = [
  routes.about,
  routes.howItWorks,
  routes.privacy,
  routes.terms,
  routes.disclaimer,
  routes.cookies,
  routes.accessibility,
  routes.help,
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
  if (path === routes.home) return ['home'];
  if (path === routes.contact) return ['contact'];
  if (path === routes.authCallback) return ['auth'];
  if (CONTENT_PATHS.includes(path)) return ['content'];
  const gated = PROTECTED[path] ?? (path.startsWith(`${routes.calendar}/`) ? 'calendar' : undefined);
  return gated ? ['auth', gated] : [];
}
