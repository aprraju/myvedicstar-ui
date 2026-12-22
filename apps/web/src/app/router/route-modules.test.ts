import { describe, expect, it } from 'vitest';

import { APP_ONLY_PATHS, GATED_PATHS, PUBLIC_PAGE_PATHS } from '../../shared/routing/served-routes';
import { routeModulesFor } from './route-modules';

describe('routeModulesFor', () => {
  it('starts the page chunk for every public page', () => {
    for (const path of PUBLIC_PAGE_PATHS) expect(routeModulesFor(path)).toHaveLength(1);
  });

  it('starts the page chunk and the auth feature (ProtectedRoute) for every gated page', () => {
    for (const path of GATED_PATHS) {
      const modules = routeModulesFor(path);
      expect(modules[0]).toBe('auth');
      expect(modules).toHaveLength(2);
    }
    expect(routeModulesFor('/astro-profiles')).toEqual(['auth', 'vedicProfiles']);
  });

  it('matches calendar deep links and trailing slashes', () => {
    expect(routeModulesFor('/calendar/2026-11-15')).toEqual(['auth', 'calendar']);
    expect(routeModulesFor('/kundali/')).toEqual(['auth', 'kundali']);
  });

  it('starts nothing for unknown paths', () => {
    expect(routeModulesFor('/no-such-page')).toEqual([]);
    expect(APP_ONLY_PATHS).toContain('/auth/callback');
    expect(routeModulesFor('/auth/callback')).toEqual(['auth']);
  });
});
