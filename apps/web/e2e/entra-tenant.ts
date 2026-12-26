import { createHash } from 'node:crypto';

import type { Page, Route } from '@playwright/test';

import { FIXED_NOW } from './fixtures';

/** Must match E2E_AUTHORITY_ORIGIN in vite.config.ts (allowed by the preview CSP). */
export const E2E_AUTHORITY = 'https://myvedicstar-e2e.ciamlogin.com';
const TENANT = 'e2e-tenant';
const ISSUER = `${E2E_AUTHORITY}/${TENANT}/v2.0`;
export const CLIENT_ID = 'e2e-web-client';
export const API_SCOPE = 'api://e2e-api/access_as_user';

const base64url = (input: Buffer | string) => Buffer.from(input).toString('base64url');

/** Unsigned test ID token (the browser never validates signatures; the API validates access tokens). */
function idToken(nonce?: string, loginHint?: string) {
  const now = Math.floor(FIXED_NOW.getTime() / 1000);
  const claims = {
    iss: ISSUER,
    aud: CLIENT_ID,
    sub: 'user-1',
    name: 'Asha',
    iat: now,
    exp: now + 3600,
    nonce,
    // Entra's optional `login_hint` claim (configured on the app registration).
    ...(loginHint ? { login_hint: loginHint } : {}),
  };
  return `${base64url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${base64url(JSON.stringify(claims))}.sig`;
}

interface EntraRecord {
  /** Downloads of the endpoint list. */
  discovery: string[];
  authorize: URLSearchParams[];
  token: URLSearchParams[];
  endSession: URLSearchParams[];
}

/**
 * Simulated tenant: discovery, /authorize (redirects back with a code), /token (authorization_code and refresh_token
 * grants, verifying PKCE) and /logout. `accessTokenLifetime` lets a test force refresh-token renewal.
 */
export async function simulateEntra(
  page: Page,
  baseURL: string,
  {
    accessTokenLifetime = 3600,
    loginHint,
    redirectUri = `${baseURL}/auth/callback`,
  }: { accessTokenLifetime?: number; loginHint?: string; redirectUri?: string } = {},
) {
  const record: EntraRecord = { discovery: [], authorize: [], token: [], endSession: [] };
  let issued = 0;
  const cors = { 'Access-Control-Allow-Origin': baseURL };

  await page.route('**/config.json', async (route) => {
    const response = await route.fetch();
    const config = (await response.json()) as Record<string, unknown>;
    await route.fulfill({
      response,
      json: {
        ...config,
        environment: 'test',
        auth: {
          mode: 'entra-external-id',
          authority: `${E2E_AUTHORITY}/`,
          tenantId: TENANT,
          clientId: CLIENT_ID,
          apiScopes: [API_SCOPE],
          redirectUri,
          postLogoutRedirectUri: `${baseURL}/`,
        },
      },
    });
  });

  await page.route(`${E2E_AUTHORITY}/**`, async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.pathname === `/${TENANT}/v2.0/.well-known/openid-configuration`) {
      record.discovery.push(url.pathname);
      return route.fulfill({
        headers: cors,
        json: {
          issuer: ISSUER,
          authorization_endpoint: `${E2E_AUTHORITY}/${TENANT}/oauth2/v2.0/authorize`,
          token_endpoint: `${E2E_AUTHORITY}/${TENANT}/oauth2/v2.0/token`,
          end_session_endpoint: `${E2E_AUTHORITY}/${TENANT}/oauth2/v2.0/logout`,
          jwks_uri: `${E2E_AUTHORITY}/${TENANT}/discovery/v2.0/keys`,
          response_types_supported: ['code'],
          code_challenge_methods_supported: ['S256'],
        },
      });
    }
    if (url.pathname.endsWith('/oauth2/v2.0/authorize')) {
      record.authorize.push(url.searchParams);
      const callback = new URL(url.searchParams.get('redirect_uri')!);
      callback.searchParams.set('code', 'auth-code-1');
      callback.searchParams.set('state', url.searchParams.get('state')!);
      return route.fulfill({ status: 302, headers: { Location: callback.toString() } });
    }
    if (url.pathname.endsWith('/oauth2/v2.0/token')) {
      const body = new URLSearchParams(route.request().postData() ?? '');
      record.token.push(body);
      const challenge = record.authorize.at(-1)?.get('code_challenge');
      const verifier = body.get('code_verifier') ?? '';
      const pkceOk = base64url(createHash('sha256').update(verifier).digest()) === challenge;
      if (
        body.get('grant_type') === 'authorization_code' &&
        (body.get('code') !== 'auth-code-1' || !pkceOk)
      ) {
        return route.fulfill({ status: 400, headers: cors, json: { error: 'invalid_grant' } });
      }
      issued += 1;
      return route.fulfill({
        headers: cors,
        json: {
          token_type: 'Bearer',
          scope: `openid profile offline_access ${API_SCOPE}`,
          access_token: `access-${issued}`,
          refresh_token: `refresh-${issued}`,
          id_token: idToken(record.authorize.at(-1)?.get('nonce') ?? undefined, loginHint),
          expires_in: issued === 1 ? accessTokenLifetime : 3600,
        },
      });
    }
    if (url.pathname.endsWith('/oauth2/v2.0/logout')) {
      record.endSession.push(url.searchParams);
      return route.fulfill({
        status: 302,
        headers: { Location: url.searchParams.get('post_logout_redirect_uri') ?? `${baseURL}/` },
      });
    }
    return route.fulfill({ status: 404, headers: cors, body: '' });
  });

  return record;
}
