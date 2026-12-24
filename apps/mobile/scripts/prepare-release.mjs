#!/usr/bin/env node
/**
 * Validates a release request and writes the per-run settings into eas.json (in the CI checkout only, never committed).
 *
 * EAS CLI takes the Play track, rollout and store credentials from the submit profile in eas.json, not from flags, and
 * forwards the build profile's `env` to its build workers. See https://docs.expo.dev/eas/json/.
 *
 * Input: RELEASE_* and MOBILE_* environment variables (see `readRequest`). Output: eas.json, and `version` in
 * $GITHUB_OUTPUT. Pass --check to validate without writing eas.json.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Workflow choice → Google Play Developer API track name. */
export const PLAY_TRACKS = { internal: 'internal', closed: 'alpha', open: 'beta', production: 'production' };

const PROFILES = ['development', 'preview', 'preview-device', 'production', 'production-apk'];
/** The scheme and path the app registers (app.config.ts, auth-client.ts); Entra must have exactly this redirect. */
const AUTH_REDIRECT = 'myvedicstar://auth/callback';
const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DESTINATIONS = {
  android: ['none', ...Object.keys(PLAY_TRACKS)],
  ios: ['none', 'testflight', 'app-store'],
};
/** QA builds point at the staging API, so they may only reach internal testers. */
const PREVIEW_DESTINATIONS = ['internal', 'testflight'];

export function readRequest(env) {
  return {
    platform: env.RELEASE_PLATFORM ?? '',
    profile: env.RELEASE_PROFILE ?? '',
    submit: env.RELEASE_SUBMIT || 'none',
    rollout: env.RELEASE_ROLLOUT || '100',
    ref: env.GITHUB_REF ?? '',
    previewApiBaseUrl: env.MOBILE_PREVIEW_API_BASE_URL ?? '',
    authConfig: env.MOBILE_AUTH_CONFIG ?? '',
    serviceAccountKeyPath: env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH ?? '',
    ascApiKeyPath: env.ASC_API_KEY_PATH ?? '',
    ascApiKeyId: env.ASC_API_KEY_ID ?? '',
    ascApiKeyIssuerId: env.ASC_API_ISSUER_ID ?? '',
    ascAppId: env.ASC_APP_ID ?? '',
  };
}

/** Problems with MOBILE_AUTH_CONFIG. The app checks it again at startup, but by then a build has been spent. */
export function authConfigProblems(text) {
  let auth;
  try {
    auth = JSON.parse(text);
  } catch {
    return ['Repository variable MOBILE_AUTH_CONFIG is not valid JSON.'];
  }
  if (auth?.mode !== 'entra-external-id') return [];
  const problems = [];
  for (const key of ['tenantId', 'clientId']) {
    if (!GUID.test(auth[key] ?? ''))
      problems.push(`MOBILE_AUTH_CONFIG: ${key} must be the ID (a GUID) from Entra.`);
  }
  if (auth.redirectUri !== AUTH_REDIRECT)
    problems.push(`MOBILE_AUTH_CONFIG: redirectUri must be ${AUTH_REDIRECT}.`);
  if (!Array.isArray(auth.apiScopes) || auth.apiScopes.length === 0) {
    problems.push('MOBILE_AUTH_CONFIG: apiScopes must list the API scope.');
  }
  return problems;
}

/** Problems with the request; empty when it may run. */
export function validateRequest(request) {
  const { platform, profile, submit, rollout, ref, authConfig } = request;
  if (!Object.hasOwn(DESTINATIONS, platform)) return [`Unknown platform "${platform}".`];
  if (!PROFILES.includes(profile)) return [`Unknown build profile "${profile}".`];
  if (!DESTINATIONS[platform].includes(submit)) return [`"${submit}" is not a destination for ${platform}.`];

  const problems = [];
  if (submit !== 'none' && profile !== 'preview' && profile !== 'production') {
    problems.push(`${profile} builds are not signed for the stores; use preview or production to submit.`);
  }
  if (profile === 'preview' && submit !== 'none' && !PREVIEW_DESTINATIONS.includes(submit)) {
    problems.push(
      `preview builds use the staging API and may only go to ${PREVIEW_DESTINATIONS.join(' / ')}.`,
    );
  }
  if (profile.startsWith('production') && ref !== 'refs/heads/main') {
    problems.push(`production builds must run from main, not ${ref || 'an unknown ref'}.`);
  }
  if (!/^\d{1,3}$/.test(rollout) || Number(rollout) < 1 || Number(rollout) > 100) {
    problems.push(`rollout must be a whole percentage from 1 to 100, not "${rollout}".`);
  }
  if (authConfig && profile !== 'development') problems.push(...authConfigProblems(authConfig));
  return problems;
}

/** major.minor from package.json, patch from the commit count: rises with every merge and matches on both platforms. */
export function releaseVersion(packageVersion, commitCount) {
  const [major, minor] = packageVersion.split('.');
  return `${major}.${minor}.${commitCount}`;
}

function apiHost(easJson, profile) {
  const env = easJson.build[profile].env ?? {};
  const inherited = easJson.build[easJson.build[profile].extends]?.env ?? {};
  const url = env.EXPO_PUBLIC_API_BASE_URL ?? inherited.EXPO_PUBLIC_API_BASE_URL;
  return url ? new URL(url).hostname : undefined;
}

/** eas.json with this run's version, environment and submit settings applied. The input is not modified. */
export function applyRequest(easJson, request, version) {
  const next = structuredClone(easJson);
  const build = next.build[request.profile];
  const isPreview = request.profile.startsWith('preview');
  build.env = {
    ...build.env,
    MOBILE_APP_VERSION: version,
    ...(request.authConfig && request.profile !== 'development'
      ? { EXPO_PUBLIC_AUTH: request.authConfig }
      : {}),
    ...(isPreview && request.previewApiBaseUrl
      ? { EXPO_PUBLIC_API_BASE_URL: request.previewApiBaseUrl }
      : {}),
  };
  // `.example` never resolves (RFC 2606): it marks an environment that does not exist yet.
  if (apiHost(next, request.profile)?.endsWith('.example')) {
    throw new Error(
      `The ${request.profile} profile still has a placeholder API address. Set repository variable MOBILE_PREVIEW_API_BASE_URL to the staging API.`,
    );
  }

  if (request.submit === 'none') return next;
  if (request.platform === 'android') {
    const staged = request.submit === 'production' && Number(request.rollout) < 100;
    next.submit[request.profile].android = {
      track: PLAY_TRACKS[request.submit],
      // Play allows a rollout fraction only on an in-progress release.
      ...(staged
        ? { releaseStatus: 'inProgress', rollout: Number(request.rollout) / 100 }
        : { releaseStatus: 'completed' }),
      ...(request.serviceAccountKeyPath ? { serviceAccountKeyPath: request.serviceAccountKeyPath } : {}),
    };
  } else {
    next.submit[request.profile].ios = Object.fromEntries(
      ['ascAppId', 'ascApiKeyPath', 'ascApiKeyId', 'ascApiKeyIssuerId']
        .filter((key) => request[key])
        .map((key) => [key, request[key]]),
    );
  }
  return next;
}

function main() {
  const easPath = resolve(mobileRoot, 'eas.json');
  const request = readRequest(process.env);
  const problems = validateRequest(request);
  if (problems.length === 0) {
    const commits = execFileSync('git', ['rev-list', '--count', 'HEAD'], {
      cwd: mobileRoot,
      encoding: 'utf8',
    }).trim();
    const { version: packageVersion } = JSON.parse(readFileSync(resolve(mobileRoot, 'package.json'), 'utf8'));
    const version = releaseVersion(packageVersion, commits);
    try {
      const next = applyRequest(JSON.parse(readFileSync(easPath, 'utf8')), request, version);
      if (!process.argv.includes('--check')) writeFileSync(easPath, `${JSON.stringify(next, null, 2)}\n`);
      if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
      console.log(`${request.platform} ${request.profile} ${version} → ${request.submit}`);
      // Client IDs are public. Printed so that a build with sign-in off, or for the wrong client, is seen before approval.
      const auth =
        request.authConfig && request.profile !== 'development' ? JSON.parse(request.authConfig) : {};
      console.log(`Sign-in: ${auth.mode ?? 'disabled'}${auth.clientId ? `, client ${auth.clientId}` : ''}`);
      return;
    } catch (error) {
      problems.push(error.message);
    }
  }
  for (const problem of problems) console.error(`::error title=Release request::${problem}`);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
