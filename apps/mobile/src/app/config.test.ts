import { readMobileConfig } from './config';

describe('readMobileConfig', () => {
  it('defaults to the local API for local development', () => {
    const result = readMobileConfig({});
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.config.environment).toBe('local');
  });

  it('requires an HTTPS API URL for deployed environments', () => {
    expect(readMobileConfig({ EXPO_PUBLIC_ENVIRONMENT: 'production' }).ok).toBe(false);
    expect(
      readMobileConfig({
        EXPO_PUBLIC_ENVIRONMENT: 'production',
        EXPO_PUBLIC_API_BASE_URL: 'http://api.example.com',
      }).ok,
    ).toBe(false);
    const ok = readMobileConfig({
      EXPO_PUBLIC_ENVIRONMENT: 'production',
      EXPO_PUBLIC_API_BASE_URL: 'https://api.example.com',
      EXPO_PUBLIC_FEATURE_FLAGS: '{"goodTime":true}',
    });
    expect(ok.ok && ok.config.featureFlags.goodTime).toBe(true);
  });

  it('separates Star and Day routes on the production gateway', () => {
    const result = readMobileConfig({
      EXPO_PUBLIC_ENVIRONMENT: 'production',
      EXPO_PUBLIC_API_BASE_URL: 'https://example.com/myvedicday/api/v1',
    });
    if (!result.ok) throw new Error(result.issues.join(', '));
    expect(result.config.apiBaseUrl).toBe('https://example.com');
    expect(result.config.endpoints.authLogin).toBe('/myvedicstar/api/v1/auth/login');
    expect(result.config.endpoints.kundaliCapabilities).toBe('/myvedicstar/api/v1/kundali/capabilities');
    expect(result.config.endpoints.panchangToday).toBe('/myvedicday/api/v1/panchang/today');
  });

  it('reports malformed feature flags', () => {
    expect(readMobileConfig({ EXPO_PUBLIC_FEATURE_FLAGS: '{oops' })).toEqual({
      ok: false,
      issues: ['featureFlags: EXPO_PUBLIC_FEATURE_FLAGS is not valid JSON'],
    });
  });
});
