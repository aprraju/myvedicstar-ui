import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { appRuntimeConfig, withSecurityPolicy } from './build-app';

const auth = {
  mode: 'entra-external-id',
  authority: 'https://tenant.ciamlogin.com/',
  tenantId: '00000000-0000-4000-8000-000000000001',
  clientId: '00000000-0000-4000-8000-000000000002',
  apiScopes: ['api://api/access_as_user'],
  redirectUri: 'myvedicstar://auth/callback',
  postLogoutRedirectUri: 'myvedicstar://',
};
const production = { MOBILE_ENVIRONMENT: 'production', MOBILE_AUTH_CONFIG: JSON.stringify(auth) };

test('production uses the website settings with the app sign-in registration', () => {
  const { config } = appRuntimeConfig(production, 'android');
  assert.equal(config.environment, 'production');
  assert.equal(config.apiBaseUrl, 'https://apim-myvedicstar-prod-xw4t.azure-api.net');
  assert.match(config.endpoints.panchangToday, /^\/myvedicday\/api\/v1\//);
  assert.equal(config.auth.mode === 'entra-external-id' && config.auth.clientId, auth.clientId);
});

test('sign-in is off without a mobile registration, never the website one', () => {
  assert.equal(appRuntimeConfig({ MOBILE_ENVIRONMENT: 'production' }, 'ios').config.auth.mode, 'disabled');
});

test('staging has its own API, no production telemetry, and refuses to guess', () => {
  const staging = { ...production, MOBILE_ENVIRONMENT: 'staging' };
  assert.throws(() => appRuntimeConfig(staging, 'android'), /MOBILE_API_BASE_URL/);
  const url = 'https://staging.myvedicstar.com/api/v1';
  const { config } = appRuntimeConfig({ ...staging, MOBILE_API_BASE_URL: url }, 'android');
  assert.equal(config.apiBaseUrl, url);
  assert.equal(config.telemetry.enabled, false);
});

test('a local build reaches the API on the developer computer', () => {
  assert.equal(new URL(appRuntimeConfig({}, 'android').config.apiBaseUrl).hostname, '10.0.2.2');
  assert.equal(new URL(appRuntimeConfig({}, 'ios').config.apiBaseUrl).hostname, 'localhost');
});

test('a configuration the app would reject stops the build', () => {
  const broken = JSON.stringify({ ...auth, clientId: '' });
  assert.throws(() => appRuntimeConfig({ ...production, MOBILE_AUTH_CONFIG: broken }, 'android'), /reject/);
});

test('the packaged page may only load and connect to its own files', () => {
  const html = withSecurityPolicy(readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8'));
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /connect-src 'self' capacitor:\/\/localhost;/);
  assert.doesNotMatch(html, /unsafe|frame-ancestors/);
  assert.throws(() => withSecurityPolicy('<html></html>'), /charset/);
});
