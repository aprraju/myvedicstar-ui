import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { test } from 'node:test';

import { createClient, createToken, sendToReview } from './app-store-review.mjs';

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const credentials = { keyId: 'KEY', issuerId: 'issuer', privateKey };
const options = { appId: '1', version: '1.0.5', buildNumber: '7', releaseType: 'MANUAL', releaseNotes: '' };
const noWait = { attempts: 2, delayMs: 0 };

/** Fake API: the first handler whose key prefixes "METHOD path" answers; every call is recorded. */
function fakeApi(handlers) {
  const calls = [];
  const api = async (method, path, data) => {
    const call = `${method} ${decodeURIComponent(path)}`;
    calls.push({ call, data });
    const key = Object.keys(handlers).find((prefix) => call.startsWith(prefix));
    assert.ok(key, `unexpected call: ${call}`);
    return typeof handlers[key] === 'function' ? handlers[key]() : handlers[key];
  };
  return { api, calls };
}

const base = {
  'GET /builds': [{ id: 'b1', attributes: { processingState: 'VALID' } }],
  'GET /apps/1/appStoreVersions': [],
  'POST /appStoreVersions': { id: 'v1' },
  'GET /reviewSubmissions?': [],
  'POST /reviewSubmissions': { id: 'r1' },
  'POST /reviewSubmissionItems': { id: 'i1' },
  'PATCH /reviewSubmissions/r1': {},
};
// "POST /reviewSubmissions" does not prefix "POST /reviewSubmissionItems", so handler order does not matter.

test('signs a verifiable ES256 token', () => {
  const [header, payload, signature] = createToken(credentials, 1_000_000).split('.');
  const key = { key: publicKey, dsaEncoding: 'ieee-p1363' };
  assert.ok(verify('sha256', Buffer.from(`${header}.${payload}`), key, Buffer.from(signature, 'base64url')));
  assert.deepEqual(JSON.parse(Buffer.from(payload, 'base64url')), {
    iss: 'issuer',
    iat: 1000,
    exp: 1600,
    aud: 'appstoreconnect-v1',
  });
});

test('creates the version with the build and submits it', async () => {
  const { api, calls } = fakeApi(base);
  assert.equal(await sendToReview(api, options, noWait), 'submitted');
  const created = calls.find(({ call }) => call === 'POST /appStoreVersions').data;
  assert.equal(created.attributes.releaseType, 'MANUAL');
  assert.equal(created.relationships.build.data.id, 'b1');
  assert.deepEqual(calls.at(-1).data.attributes, { submitted: true });
});

test('waits while Apple processes the build and stops on an invalid one', async () => {
  const states = ['PROCESSING', 'VALID'];
  const processing = fakeApi({
    ...base,
    'GET /builds': () => [{ id: 'b1', attributes: { processingState: states.shift() } }],
  });
  assert.equal(await sendToReview(processing.api, options, noWait), 'submitted');

  const invalid = fakeApi({ 'GET /builds': [{ id: 'b1', attributes: { processingState: 'INVALID' } }] });
  await assert.rejects(sendToReview(invalid.api, options, noWait), /rejected build/);
  const missing = fakeApi({ 'GET /builds': [] });
  await assert.rejects(sendToReview(missing.api, options, noWait), /not finished processing/);
});

test('a re-run reuses the unfinished version and review submission', async () => {
  const { api, calls } = fakeApi({
    ...base,
    'GET /apps/1/appStoreVersions': [
      { id: 'v1', attributes: { versionString: '1.0.4', appVersionState: 'PREPARE_FOR_SUBMISSION' } },
    ],
    'PATCH /appStoreVersions/v1': { id: 'v1' },
    'GET /appStoreVersions/v1/appStoreVersionLocalizations': [{ id: 'l1' }],
    'PATCH /appStoreVersionLocalizations/l1': {},
    'GET /reviewSubmissions?': [{ id: 'r1' }],
    'GET /reviewSubmissions/r1/items': [
      { relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: 'v1' } } } },
    ],
  });
  await sendToReview(api, { ...options, releaseNotes: 'Fixes' }, noWait);
  assert.equal(
    calls.some(({ call }) => call.startsWith('POST')),
    false,
  );
});

test('does nothing when the version is already in review', async () => {
  const { api, calls } = fakeApi({
    ...base,
    'GET /apps/1/appStoreVersions': [
      { id: 'v1', attributes: { versionString: '1.0.5', appVersionState: 'WAITING_FOR_REVIEW' } },
    ],
  });
  assert.equal(await sendToReview(api, options, noWait), 'already-submitted');
  assert.equal(calls.length, 2);
});

test('reports the reason Apple gives', async () => {
  const api = createClient(
    credentials,
    async () => new Response(JSON.stringify({ errors: [{ detail: 'Missing screenshot' }] }), { status: 409 }),
  );
  await assert.rejects(api('GET', '/builds?x=1'), /GET \/builds → 409: Missing screenshot/);
});
