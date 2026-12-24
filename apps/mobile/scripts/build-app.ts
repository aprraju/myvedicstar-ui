/**
 * Packages the web app for Android or iOS: builds apps/web, adds the app's runtime configuration and security policy,
 * and copies the result into the native project.
 *
 *   npm run build:app -w @myvedicstar/mobile -- android
 *
 * EAS runs it after `npm ci` (package.json, eas-build-post-install) with the profile's environment from eas.json:
 * MOBILE_ENVIRONMENT (local | test | staging | production), MOBILE_API_BASE_URL and MOBILE_AUTH_CONFIG.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';

import { parseAppConfig } from '@myvedicstar/config';

import { renderRuntimeConfig } from '../../../infrastructure/web/static-web-apps/scripts/runtime-config';
import { buildContentSecurityPolicy } from '../../web/security/headers';

const mobileRoot = resolve(import.meta.dirname, '..');
const repoRoot = resolve(mobileRoot, '../..');
const webRoot = resolve(repoRoot, 'apps/web');
const www = resolve(mobileRoot, 'www');

type Platform = 'android' | 'ios';
type Env = Readonly<Record<string, string | undefined>>;

/**
 * The app's `/config.json`: the website's own settings with the app's sign-in registration, so the two cannot drift
 * apart. Everything in it is public.
 */
export function appRuntimeConfig(env: Env, platform: Platform) {
  const environment = env.MOBILE_ENVIRONMENT || 'local';
  const raw =
    environment === 'local' || environment === 'test'
      ? developerConfig(env, platform, environment)
      : deployedConfig(env, environment);
  const parsed = parseAppConfig(raw);
  if (!parsed.ok) throw new Error(`The app would reject this configuration:\n${parsed.issues.join('\n')}`);
  return { raw, config: parsed.config };
}

function deployedConfig(env: Env, environment: string): Record<string, unknown> {
  const website: Record<string, string | undefined> = parseEnv(
    readFileSync(resolve(repoRoot, 'infrastructure/web/static-web-apps/environments/production.env'), 'utf8'),
  );
  if (environment !== 'production') {
    if (!env.MOBILE_API_BASE_URL) throw new Error(`MOBILE_API_BASE_URL is required for ${environment}.`);
    Object.assign(website, {
      MVS_ENVIRONMENT: environment,
      MVS_API_BASE_URL: env.MOBILE_API_BASE_URL,
      MVS_API_ENDPOINT_PREFIX: undefined,
      MVS_TELEMETRY_ENABLED: 'false',
      MVS_APPINSIGHTS_CONNECTION_STRING: undefined,
    });
  }
  const rendered = renderRuntimeConfig(website);
  if (!rendered.ok) throw new Error(rendered.issues.join('\n'));
  // The website's own registration accepts only its https redirect, so without MOBILE_AUTH_CONFIG sign-in is off.
  const auth: unknown = env.MOBILE_AUTH_CONFIG ? JSON.parse(env.MOBILE_AUTH_CONFIG) : { mode: 'disabled' };
  return { ...rendered.raw, auth };
}

/** An API on the developer's computer: the Android emulator reaches it as 10.0.2.2, the iOS simulator as localhost. */
function developerConfig(env: Env, platform: Platform, environment: string): Record<string, unknown> {
  const config = JSON.parse(readFileSync(resolve(webRoot, 'public/config.json'), 'utf8')) as {
    apiBaseUrl: string;
  };
  return {
    ...config,
    environment,
    apiBaseUrl:
      env.MOBILE_API_BASE_URL ||
      (platform === 'android' ? config.apiBaseUrl.replace('localhost', '10.0.2.2') : config.apiBaseUrl),
    // The emulator test signs in without a provider; the schema refuses this outside local and test.
    ...(environment === 'test' ? { auth: { mode: 'mock' }, locationSearch: { enabled: false } } : {}),
  };
}

/**
 * The website's policy as a <meta> tag, because no server sends headers here. API requests go through the phone
 * (apps/web/src/shared/native/native-fetch.ts), so the page itself may connect to nothing but the app's own files.
 */
export function withSecurityPolicy(html: string): string {
  const policy = buildContentSecurityPolicy({ connectSrc: [], upgradeInsecureRequests: false })
    .split('; ')
    .filter((directive) => !directive.startsWith('frame-ancestors')) // Ignored in a <meta> tag.
    .join('; ')
    .replaceAll("'self'", "'self' capacitor://localhost"); // The page's origin on iOS.
  const charset = '<meta charset="UTF-8" />';
  if (!html.includes(charset)) throw new Error('apps/web/index.html has no charset to add the policy after.');
  return html.replace(
    charset,
    `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
  );
}

function main() {
  const platform = process.argv[2] ?? process.env.EAS_BUILD_PLATFORM;
  if (platform !== 'android' && platform !== 'ios') {
    console.error('Usage: npm run build:app -w @myvedicstar/mobile -- android|ios');
    process.exit(1);
  }
  const { raw, config } = appRuntimeConfig(process.env, platform); // Fails before the build does.
  const run = (command: string, args: string[], cwd: string) =>
    execFileSync(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });

  run('npm', ['run', 'build', '-w', '@myvedicstar/web'], repoRoot);
  rmSync(www, { recursive: true, force: true });
  // Source maps stay out of the app, as they stay off the website.
  cpSync(resolve(webRoot, 'dist'), www, { recursive: true, filter: (source) => !source.endsWith('.map') });
  writeFileSync(resolve(www, 'config.json'), JSON.stringify(raw));
  const index = resolve(www, 'index.html');
  writeFileSync(index, withSecurityPolicy(readFileSync(index, 'utf8')));
  run('npx', ['cap', 'sync', platform], mobileRoot);

  console.log(
    `Packaged the web app for ${platform}: ${config.environment}, API ${config.apiBaseUrl}, sign-in ${config.auth.mode}.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
