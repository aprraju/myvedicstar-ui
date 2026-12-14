import { describe, expect, it } from 'vitest';

import { gatewayEndpoints, isStarRoute } from './endpoints';

describe('gateway routing', () => {
  it('sends every location lookup to MyVedicDay', () => {
    const endpoints = gatewayEndpoints('/myvedicday/api/v1');

    // The GeoNames lookups moved from MyVedicStar to MyVedicDay with the repository split.
    expect(endpoints.locationsResolve).toBe('/myvedicday/api/v1/locations/resolve');
    expect(endpoints.locationsSearch).toBe('/myvedicday/api/v1/locations/search');
    expect(endpoints.locationsPostal).toBe('/myvedicday/api/v1/locations/postal');
    expect(endpoints.locationsReverse).toBe('/myvedicday/api/v1/locations/reverse');
    expect(endpoints.locationsTimezone).toBe('/myvedicday/api/v1/locations/timezone');
    expect(endpoints.locationsCountries).toBe('/myvedicday/api/v1/locations/countries');
    expect(endpoints.locationsRegions).toBe('/myvedicday/api/v1/locations/regions');
    expect(endpoints.locationsAddressCities).toBe('/myvedicday/api/v1/locations/address-cities');
  });

  it('keeps account, settings, profile and Kundali routes on MyVedicStar', () => {
    for (const path of [
      '/auth/login',
      '/settings',
      '/settings/locations',
      '/email/send',
      '/vedic-profiles',
      '/kundali/x/overview',
    ]) {
      expect(isStarRoute(path)).toBe(true);
    }
    for (const path of ['/locations/search', '/locations/countries', '/panchang/today', '/traditions']) {
      expect(isStarRoute(path)).toBe(false);
    }
  });
});
