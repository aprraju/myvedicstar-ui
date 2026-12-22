import type { RouteModule } from './route-module-sources';

export { type RouteModule, routeModulesFor } from './route-module-sources';

/**
 * The lazily loaded page modules, one loader each. The router (router.tsx) loads pages only through these, and
 * `early-route-request.ts` calls the same loaders for the current URL as soon as the entry script starts running, so a
 * page refresh downloads its page chunk alongside the entry instead of after the runtime config, the identity client
 * and the first render. A module is fetched once: the router's later call resolves to the same module.
 *
 * Kept free of other imports: it is evaluated before the rest of the app. Each loader must import the file listed for
 * it in `ROUTE_MODULE_SOURCES` (route-module-sources.ts), which the build uses to preload page chunks from the HTML.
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
} as const satisfies Record<RouteModule, () => Promise<unknown>>;
