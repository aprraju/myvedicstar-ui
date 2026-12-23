#!/usr/bin/env node
/**
 * Sends an uploaded iOS build to App Review through the App Store Connect API (EAS Submit only uploads the binary):
 * wait for Apple to process the build → create or reuse the App Store version → attach the build → submit for review.
 *
 * Safe to re-run: every step reuses what an earlier attempt created.
 * API: https://developer.apple.com/documentation/appstoreconnectapi
 */
import { sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const API = 'https://api.appstoreconnect.apple.com/v1';
/** Version states in which Apple lets the build and metadata change. */
const EDITABLE = [
  'PREPARE_FOR_SUBMISSION',
  'DEVELOPER_REJECTED',
  'REJECTED',
  'METADATA_REJECTED',
  'INVALID_BINARY',
];
const SUBMITTED = ['WAITING_FOR_REVIEW', 'IN_REVIEW', 'ACCEPTED', 'PENDING_DEVELOPER_RELEASE'];

export function createToken({ keyId, issuerId, privateKey }, now = Date.now()) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const issuedAt = Math.floor(now / 1000);
  const body = `${encode({ alg: 'ES256', kid: keyId, typ: 'JWT' })}.${encode({
    iss: issuerId,
    iat: issuedAt,
    exp: issuedAt + 600,
    aud: 'appstoreconnect-v1',
  })}`;
  const signature = sign('sha256', Buffer.from(body), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return `${body}.${signature.toString('base64url')}`;
}

export function createClient(credentials, fetchImpl = fetch) {
  return async function request(method, path, data) {
    const response = await fetchImpl(`${API}${path}`, {
      method,
      // Tokens are short-lived and processing can take an hour, so sign each request.
      headers: { Authorization: `Bearer ${createToken(credentials)}`, 'Content-Type': 'application/json' },
      ...(data ? { body: JSON.stringify({ data }) } : {}),
    });
    const text = await response.text();
    if (!response.ok) {
      let detail = text;
      try {
        detail = JSON.parse(text)
          .errors.map((error) => error.detail ?? error.title)
          .join('; ');
      } catch {
        // Not a JSON:API error body; report it as is.
      }
      throw new Error(`App Store Connect ${method} ${path.split('?')[0]} → ${response.status}: ${detail}`);
    }
    return text ? JSON.parse(text).data : undefined;
  };
}

const link = (type, id) => ({ data: { type, id } });

export async function waitForBuild(
  api,
  { appId, version, buildNumber },
  { attempts = 60, delayMs = 60_000 } = {},
) {
  const query = new URLSearchParams({
    'filter[app]': appId,
    'filter[preReleaseVersion.version]': version,
    'filter[version]': buildNumber,
  });
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const [build] = await api('GET', `/builds?${query}`);
    const state = build?.attributes.processingState ?? 'not visible yet';
    if (state === 'VALID') return build;
    if (state === 'INVALID' || state === 'FAILED') {
      throw new Error(`Apple rejected build ${version} (${buildNumber}) during processing: ${state}.`);
    }
    console.log(`Build ${version} (${buildNumber}): ${state}`);
    if (attempt < attempts) await sleep(delayMs);
  }
  throw new Error(
    `Apple has not finished processing build ${version} (${buildNumber}). Re-run this job later.`,
  );
}

/** The App Store version to submit, or undefined when this version is already with App Review. */
export async function prepareVersion(api, { appId, version, releaseType, buildId }) {
  const versions = await api('GET', `/apps/${appId}/appStoreVersions?filter[platform]=IOS&limit=50`);
  const stateOf = (item) => item.attributes.appVersionState ?? item.attributes.appStoreState;
  if (
    versions.some((item) => item.attributes.versionString === version && SUBMITTED.includes(stateOf(item)))
  ) {
    return undefined;
  }

  const attributes = { versionString: version, releaseType };
  const relationships = { build: link('builds', buildId) };
  // Apple allows one editable version at a time: an unfinished one is taken over rather than duplicated.
  const editable = versions.find((item) => EDITABLE.includes(stateOf(item)));
  if (editable) {
    return api('PATCH', `/appStoreVersions/${editable.id}`, {
      type: 'appStoreVersions',
      id: editable.id,
      attributes,
      relationships,
    });
  }
  return api('POST', '/appStoreVersions', {
    type: 'appStoreVersions',
    attributes: { platform: 'IOS', ...attributes },
    relationships: { app: link('apps', appId), ...relationships },
  });
}

export async function setReleaseNotes(api, versionId, whatsNew) {
  const localizations = await api('GET', `/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
  for (const { id } of localizations) {
    await api('PATCH', `/appStoreVersionLocalizations/${id}`, {
      type: 'appStoreVersionLocalizations',
      id,
      attributes: { whatsNew },
    });
  }
}

export async function submitVersion(api, { appId, versionId }) {
  const query = new URLSearchParams({
    'filter[app]': appId,
    'filter[platform]': 'IOS',
    'filter[state]': 'READY_FOR_REVIEW',
  });
  const [draft] = await api('GET', `/reviewSubmissions?${query}`);
  const submission =
    draft ??
    (await api('POST', '/reviewSubmissions', {
      type: 'reviewSubmissions',
      attributes: { platform: 'IOS' },
      relationships: { app: link('apps', appId) },
    }));
  const items = draft ? await api('GET', `/reviewSubmissions/${draft.id}/items?include=appStoreVersion`) : [];
  if (!items.some((item) => item.relationships?.appStoreVersion?.data?.id === versionId)) {
    await api('POST', '/reviewSubmissionItems', {
      type: 'reviewSubmissionItems',
      relationships: {
        reviewSubmission: link('reviewSubmissions', submission.id),
        appStoreVersion: link('appStoreVersions', versionId),
      },
    });
  }
  await api('PATCH', `/reviewSubmissions/${submission.id}`, {
    type: 'reviewSubmissions',
    id: submission.id,
    attributes: { submitted: true },
  });
}

export async function sendToReview(api, options, waitOptions) {
  const build = await waitForBuild(api, options, waitOptions);
  const version = await prepareVersion(api, { ...options, buildId: build.id });
  if (!version) return 'already-submitted';
  if (options.releaseNotes) await setReleaseNotes(api, version.id, options.releaseNotes);
  await submitVersion(api, { appId: options.appId, versionId: version.id });
  return 'submitted';
}

async function main() {
  const { env } = process;
  const api = createClient({
    keyId: env.ASC_API_KEY_ID,
    issuerId: env.ASC_API_ISSUER_ID,
    privateKey: readFileSync(env.ASC_API_KEY_PATH, 'utf8'),
  });
  const result = await sendToReview(api, {
    appId: env.ASC_APP_ID,
    version: env.RELEASE_VERSION,
    buildNumber: env.RELEASE_BUILD_NUMBER,
    releaseType: env.RELEASE_AUTOMATICALLY === 'true' ? 'AFTER_APPROVAL' : 'MANUAL',
    releaseNotes: env.RELEASE_NOTES,
  });
  console.log(`iOS ${env.RELEASE_VERSION} (${env.RELEASE_BUILD_NUMBER}): ${result}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`::error title=App Review submission::${error.message}`);
    process.exit(1);
  });
}
