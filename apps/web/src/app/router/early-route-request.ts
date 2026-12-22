// Imported by main.tsx right after the runtime config request: starts downloading the current page's chunks while the
// rest of the entry script is still being evaluated. Failures are left to the router, which loads them again.
import { routeModules, routeModulesFor } from './route-modules';

for (const name of routeModulesFor(window.location.pathname)) {
  routeModules[name]().catch(() => undefined);
}
