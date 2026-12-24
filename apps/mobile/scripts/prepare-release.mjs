#!/usr/bin/env node
/**
 * Validates a release request and writes the per-run settings into eas.json and the native projects (in the CI checkout
 * only, never committed).
 *
 * EAS CLI takes the Play track, rollout and store credentials from the submit profile in eas.json, not from flags, and
 * forwards the build profile's `env` to its build workers, where scripts/build-app.ts reads it.
 * See https://docs.expo.dev/eas/json/.
 *
 * Input: RELEASE_* and MOBILE_* environment variables (see `readRequest`). Output: those files, and `version`
 * in $GITHUB_OUTPUT. Pass --check to validate without writing files.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const mobileRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Workflow choice → Google Play Developer API track name. */
export const PLAY_TRACKS = { internal: 'internal', closed: 'alpha', open: 'beta', production: 'production' };

const PROFILES = ['development', 'preview', 'preview-device', 'production', 'production-apk'];
/** The scheme and path the app registers (AndroidManifest.xml, Info.plist, native-sign-in.ts); Entra must have exactly this redirect. */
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

/**
 * The native project files that carry the app's version and identity, with a function for each that writes them.
 * Preview and development builds get their own name and ID, so they install beside the store app.
 */
const NATIVE_FILES = {
  'android/app/build.gradle': (text, { version, suffix }) =>
    replace(
      replace(text, /versionName ".*"/, `versionName "${version}"`),
      /(applicationId ".*?)"/,
      `$1${suffix}"`,
    ),
  'android/app/src/main/res/values/strings.xml': (text, { label }) =>
    replace(text, /(name="app_name">[^<]*)/, `$1${label}`),
  'apple/App/App.xcodeproj/project.pbxproj': (text, { version, suffix }) =>
    replace(
      replace(text, /MARKETING_VERSION = .*;/g, `MARKETING_VERSION = ${version};`),
      /(PRODUCT_BUNDLE_IDENTIFIER = [\w.]+);/g,
      `$1${suffix};`,
    ),
  'apple/App/App/Info.plist': (text, { label }) =>
    replace(text, /(<key>CFBundleDisplayName<\/key>\s*<string>[^<]*)/, `$1${label}`),
};

function replace(text, pattern, replacement) {
  const next = text.replace(pattern, replacement);
  if (next === text && text.search(pattern) === -1)
    throw new Error(`Nothing in the native project matches ${pattern}.`);
  return next;
}

/** Native project files for this run, by path. `read` returns a file's committed text. */
export function applyIdentity(read, request, version) {
  const environment = request.profile.startsWith('production')
    ? ''
    : request.profile.startsWith('preview')
      ? 'staging'
      : 'local';
  const identity = {
    version,
    suffix: environment && `.${environment}`,
    label: environment && ` (${environment})`,
  };
  return Object.fromEntries(
    Object.entries(NATIVE_FILES).map(([path, write]) => [path, write(read(path), identity)]),
  );
}

/** eas.json with this run's environment and submit settings applied. The input is not modified. */
export function applyRequest(easJson, request) {
  const next = structuredClone(easJson);
  const build = next.build[request.profile];
  const isPreview = request.profile.startsWith('preview');
  if (isPreview && !request.previewApiBaseUrl) {
    throw new Error(
      `${request.profile} builds need the staging API: set repository variable MOBILE_PREVIEW_API_BASE_URL.`,
    );
  }
  // An `env` here replaces nothing: EAS merges it over the profile this one extends.
  build.env = {
    ...build.env,
    ...(request.authConfig && request.profile !== 'development'
      ? { MOBILE_AUTH_CONFIG: request.authConfig }
      : {}),
    ...(isPreview ? { MOBILE_API_BASE_URL: request.previewApiBaseUrl } : {}),
  };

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
      const next = applyRequest(JSON.parse(readFileSync(easPath, 'utf8')), request);
      const native = applyIdentity(
        (path) => readFileSync(resolve(mobileRoot, path), 'utf8'),
        request,
        version,
      );
      if (!process.argv.includes('--check')) {
        writeFileSync(easPath, `${JSON.stringify(next, null, 2)}\n`);
        for (const [path, text] of Object.entries(native)) writeFileSync(resolve(mobileRoot, path), text);
      }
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
