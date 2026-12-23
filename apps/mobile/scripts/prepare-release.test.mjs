import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { applyRequest, readRequest, releaseVersion, validateRequest } from './prepare-release.mjs';

const easJson = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
const request = (overrides = {}) =>
  readRequest({
    RELEASE_PLATFORM: 'android',
    RELEASE_PROFILE: 'production',
    RELEASE_SUBMIT: 'production',
    RELEASE_ROLLOUT: '10',
    GITHUB_REF: 'refs/heads/main',
    EAS_PROJECT_ID: 'project-id',
    ...overrides,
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
    [{ EAS_PROJECT_ID: '' }, /EAS_PROJECT_ID/],
    [{ MOBILE_AUTH_CONFIG: '{' }, /MOBILE_AUTH_CONFIG/],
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
      applyRequest(easJson, request({ RELEASE_SUBMIT: submit }), '1.0.1').submit.production.android.track,
      track,
    );
  }
});

test('stages production only, as a fraction', () => {
  const staged = applyRequest(easJson, request(), '1.0.1').submit.production.android;
  assert.equal(staged.releaseStatus, 'inProgress');
  assert.equal(staged.rollout, 0.1);
  for (const overrides of [{ RELEASE_ROLLOUT: '100' }, { RELEASE_SUBMIT: 'internal' }]) {
    const full = applyRequest(easJson, request(overrides), '1.0.1').submit.production.android;
    assert.equal(full.releaseStatus, 'completed');
    assert.equal('rollout' in full, false);
  }
});

test('refuses the placeholder staging API until a real one is configured', () => {
  for (const RELEASE_PROFILE of ['preview', 'preview-device']) {
    const preview = { RELEASE_PROFILE, RELEASE_SUBMIT: 'none' };
    assert.throws(() => applyRequest(easJson, request(preview), '1.0.1'), /MOBILE_PREVIEW_API_BASE_URL/);
    const url = 'https://staging.myvedicstar.com/api/v1';
    const next = applyRequest(easJson, request({ ...preview, MOBILE_PREVIEW_API_BASE_URL: url }), '1.0.1');
    assert.equal(next.build[RELEASE_PROFILE].env.EXPO_PUBLIC_API_BASE_URL, url);
  }
});

test('never applies the staging API to production', () => {
  const next = applyRequest(
    easJson,
    request({ MOBILE_PREVIEW_API_BASE_URL: 'https://staging.test' }),
    '1.0.1',
  );
  assert.equal(
    next.build.production.env.EXPO_PUBLIC_API_BASE_URL,
    easJson.build.production.env.EXPO_PUBLIC_API_BASE_URL,
  );
});

test('version keeps major.minor and takes the commit count as patch', () => {
  assert.equal(releaseVersion('1.4.0', '312'), '1.4.312');
});
