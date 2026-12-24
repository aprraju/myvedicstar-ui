import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  applyIdentity,
  applyRequest,
  readRequest,
  releaseVersion,
  validateRequest,
} from './prepare-release.mjs';

const easJson = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
const request = (overrides = {}) =>
  readRequest({
    RELEASE_PLATFORM: 'android',
    RELEASE_PROFILE: 'production',
    RELEASE_SUBMIT: 'production',
    RELEASE_ROLLOUT: '10',
    GITHUB_REF: 'refs/heads/main',
    ...overrides,
  });

const authConfig = (overrides = {}) =>
  JSON.stringify({
    mode: 'entra-external-id',
    authority: 'https://tenant.ciamlogin.com/',
    tenantId: '00000000-0000-4000-8000-000000000001',
    clientId: '00000000-0000-4000-8000-000000000002',
    apiScopes: ['api://api/access_as_user'],
    redirectUri: 'myvedicstar://auth/callback',
    ...overrides,
  });

test('an installable production APK has sign-in and the production API', () => {
  const apk = request({
    RELEASE_PROFILE: 'production-apk',
    RELEASE_SUBMIT: 'none',
    MOBILE_AUTH_CONFIG: authConfig(),
  });
  assert.deepEqual(validateRequest(apk), []);
  const profile = applyRequest(easJson, apk).build['production-apk'];
  assert.equal(profile.env.MOBILE_AUTH_CONFIG, authConfig());
  assert.equal(profile.extends, 'production');
  assert.equal(profile.android.buildType, 'apk');
});

test('accepts a production release from main', () => {
  assert.deepEqual(validateRequest(request()), []);
});

test('rejects unsafe or impossible requests', () => {
  for (const [overrides, expected] of [
    [{ RELEASE_PROFILE: 'preview', RELEASE_SUBMIT: 'production' }, /staging API/],
    [{ RELEASE_PROFILE: 'preview', RELEASE_SUBMIT: 'open' }, /staging API/],
    [{ RELEASE_PROFILE: 'preview-device', RELEASE_SUBMIT: 'internal' }, /not signed for the stores/],
    [{ GITHUB_REF: 'refs/heads/feature' }, /must run from main/],
    [{ RELEASE_SUBMIT: 'testflight' }, /not a destination/],
    [{ RELEASE_ROLLOUT: '0' }, /rollout/],
    [{ RELEASE_ROLLOUT: '101' }, /rollout/],
    [{ RELEASE_ROLLOUT: '10; rm -rf /' }, /rollout/],
    [{ RELEASE_PROFILE: 'production-apk', RELEASE_SUBMIT: 'internal' }, /not signed for the stores/],
    [
      { RELEASE_PROFILE: 'production-apk', RELEASE_SUBMIT: 'none', GITHUB_REF: 'refs/heads/feature' },
      /must run from main/,
    ],
    [{ MOBILE_AUTH_CONFIG: '{' }, /MOBILE_AUTH_CONFIG/],
    [{ MOBILE_AUTH_CONFIG: authConfig({ clientId: 'YOUR_MOBILE_CLIENT_ID' }) }, /clientId/],
    [
      { MOBILE_AUTH_CONFIG: authConfig({ redirectUri: 'https://www.example.com/auth/callback' }) },
      /redirectUri/,
    ],
  ]) {
    assert.match(validateRequest(request(overrides)).join('\n'), expected, JSON.stringify(overrides));
  }
});

test('maps each destination to the Play API track name', () => {
  for (const [submit, track] of [
    ['internal', 'internal'],
    ['closed', 'alpha'],
    ['open', 'beta'],
    ['production', 'production'],
  ]) {
    assert.equal(
      applyRequest(easJson, request({ RELEASE_SUBMIT: submit })).submit.production.android.track,
      track,
    );
  }
});

test('stages production only, as a fraction', () => {
  const staged = applyRequest(easJson, request()).submit.production.android;
  assert.equal(staged.releaseStatus, 'inProgress');
  assert.equal(staged.rollout, 0.1);
  for (const overrides of [{ RELEASE_ROLLOUT: '100' }, { RELEASE_SUBMIT: 'internal' }]) {
    const full = applyRequest(easJson, request(overrides)).submit.production.android;
    assert.equal(full.releaseStatus, 'completed');
    assert.equal('rollout' in full, false);
  }
});

test('refuses a preview build until the staging API is configured', () => {
  for (const RELEASE_PROFILE of ['preview', 'preview-device']) {
    const preview = { RELEASE_PROFILE, RELEASE_SUBMIT: 'none' };
    assert.throws(() => applyRequest(easJson, request(preview)), /MOBILE_PREVIEW_API_BASE_URL/);
    const url = 'https://staging.myvedicstar.com/api/v1';
    const next = applyRequest(easJson, request({ ...preview, MOBILE_PREVIEW_API_BASE_URL: url }));
    assert.equal(next.build[RELEASE_PROFILE].env.MOBILE_API_BASE_URL, url);
  }
});

test('never applies the staging API to production', () => {
  const next = applyRequest(easJson, request({ MOBILE_PREVIEW_API_BASE_URL: 'https://staging.test' }));
  assert.deepEqual(next.build.production.env, { MOBILE_ENVIRONMENT: 'production' });
});

test('writes the version and identity into the native projects', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const files = (RELEASE_PROFILE) =>
    Object.values(applyIdentity(read, request({ RELEASE_PROFILE }), '0.1.207')).join('\n');
  const production = files('production-apk');
  assert.match(production, /versionName "0\.1\.207"/);
  assert.equal(production.match(/MARKETING_VERSION = 0\.1\.207;/g).length, 2);
  assert.match(production, /applicationId "com\.myvedicstar\.app"/);
  assert.match(production, /name="app_name">My Vedic Star</);

  const preview = files('preview');
  assert.match(preview, /applicationId "com\.myvedicstar\.app\.staging"/);
  assert.equal(preview.match(/PRODUCT_BUNDLE_IDENTIFIER = com\.myvedicstar\.app\.staging;/g).length, 2);
  assert.equal(preview.match(/>My Vedic Star \(staging\)</g).length, 2);
  assert.throws(() => applyIdentity(() => '', request(), '0.1.207'), /native project/);
});

test('version keeps major.minor and takes the commit count as patch', () => {
  assert.equal(releaseVersion('1.4.0', '312'), '1.4.312');
});
