import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import {
  createAuthClient,
  createDisabledAuthClient,
  createInMemoryAuthClient,
  userFromIdToken,
} from './auth-client';

const base64url = (value: object) =>
  globalThis.btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('mobile auth clients', () => {
  it('disabled client is signed out and never returns a token', async () => {
    const client = createDisabledAuthClient();
    expect(client.enabled).toBe(false);
    expect(client.getState()).toEqual({ status: 'ready', user: null });
    expect(await client.getAccessToken()).toBeNull();
  });

  it('mock mode signs in instantly for local development and tests', async () => {
    const client = createAuthClient({ mode: 'mock', providers: ['email'] });
    await client.signIn({ intent: 'login', provider: 'email' });
    expect(client.getState().user?.id).toBe('mock-user');
    await client.signOut();
    expect(client.getState().user).toBeNull();
  });

  it('notifies subscribers and forgets the session on 401', async () => {
    const client = createInMemoryAuthClient({ user: { id: 'u' } });
    const listener = jest.fn();
    client.subscribe(listener);
    client.handleUnauthorized();
    expect(listener).toHaveBeenCalled();
    expect(await client.getAccessToken()).toBeNull();
  });
});

describe('userFromIdToken', () => {
  it('reads only the subject and display name', () => {
    const token = `x.${base64url({ sub: 'user-1', name: 'Asha', email: 'a@b.co' })}.sig`;
    expect(userFromIdToken(token)).toEqual({ id: 'user-1', displayName: 'Asha' });
  });

  it('rejects malformed tokens', () => {
    expect(userFromIdToken('not-a-jwt')).toBeNull();
    expect(userFromIdToken(undefined)).toBeNull();
  });
});

jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
// Native only: a fixed verifier and digest are enough to follow the request.
jest.mock('expo-crypto', () => ({
  getRandomValues: (values: Uint8Array) => values.fill(7),
  digestStringAsync: jest.fn(async () => 'digest'),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { BASE64: 'base64' },
}));

describe('Entra sign-in in the system browser (simulated tenant)', () => {
  const issuer = 'https://tenant.ciamlogin.com/tenant-id/v2.0';
  const idToken = `x.${base64url({ sub: 'user-1', name: 'Asha' })}.sig`;
  const client = () =>
    createAuthClient({
      mode: 'entra-external-id',
      authority: 'https://tenant.ciamlogin.com/',
      tenantId: 'tenant-id',
      clientId: 'mobile-client',
      apiScopes: ['api://api/access_as_user'],
      redirectUri: 'myvedicstar://auth/callback',
      postLogoutRedirectUri: 'myvedicstar://',
      providers: ['email'],
    });
  const json = (body: object, status = 200) => ({
    ok: status < 400,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  });
  let token: jest.Mock;
  const realFetch = globalThis.fetch;

  beforeEach(() => {
    token = jest.fn(async () =>
      json({ access_token: 'access', refresh_token: 'refresh', id_token: idToken, expires_in: 3600 }),
    );
    globalThis.fetch = jest.fn(async (url: string, init?: { body?: string }) =>
      String(url) === `${issuer}/.well-known/openid-configuration`
        ? json({ authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token` })
        : token(url, init),
    ) as unknown as typeof fetch;
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('returns through the registered redirect and exchanges the code with PKCE', async () => {
    let asked = new URLSearchParams();
    jest.mocked(WebBrowser.openAuthSessionAsync).mockImplementation(async (url, redirect) => {
      asked = new URLSearchParams(url.split('?')[1]);
      return { type: 'success', url: `${redirect}?code=the-code&state=${asked.get('state')}` };
    });
    const auth = client();
    await auth.signIn({ intent: 'login', provider: 'email' });

    expect(asked.get('redirect_uri')).toBe('myvedicstar://auth/callback');
    expect(asked.get('client_id')).toBe('mobile-client');
    expect(asked.get('scope')).toBe('openid profile offline_access api://api/access_as_user');
    expect(asked.get('code_challenge_method')).toBe('S256');
    const body = new URLSearchParams(token.mock.calls[0][1].body);
    expect(body.get('code')).toBe('the-code');
    expect(body.get('code_verifier')).toBeTruthy();
    expect(body.get('redirect_uri')).toBe('myvedicstar://auth/callback');
    expect(auth.getState().user).toEqual({ id: 'user-1', displayName: 'Asha' });
    expect(await auth.getAccessToken()).toBe('access');
  });

  it.each(['login', 'register'] as const)('goes straight to Google from %s', async (intent) => {
    let asked = new URLSearchParams();
    jest.mocked(WebBrowser.openAuthSessionAsync).mockImplementation(async (url, redirect) => {
      asked = new URLSearchParams(url.split('?')[1]);
      return { type: 'success', url: `${redirect}?code=c&state=${asked.get('state')}` };
    });
    await client().signIn({ intent, provider: 'google' });
    expect(asked.get('domain_hint')).toBe('Google');
    expect(asked.get('prompt')).toBeNull();

    await client().signIn({ intent, provider: 'email' });
    expect(asked.get('domain_hint')).toBeNull();
    expect(asked.get('prompt')).toBe(intent === 'register' ? 'create' : null);
  });

  it.each([
    ['error=access_denied&error_description=AADSTS65001%3A%20not%20consented', 'AADSTS65001'],
    ['error=server_error', 'server_error'],
    ['error=%3Cb%3E', 'unknown'],
  ])('names the reason when the provider sends back %s', async (query, reason) => {
    jest.mocked(WebBrowser.openAuthSessionAsync).mockImplementation(async (url, redirect) => ({
      type: 'success',
      url: `${redirect}?${query}&state=${new URLSearchParams(url.split('?')[1]).get('state')}`,
    }));
    await expect(client().signIn({ intent: 'login' })).rejects.toMatchObject({
      name: 'SignInFailed',
      reason,
    });
    expect(token).not.toHaveBeenCalled();
  });

  it('names the reason when the code is refused, or the step when there is no answer', async () => {
    jest.mocked(WebBrowser.openAuthSessionAsync).mockImplementation(async (url, redirect) => ({
      type: 'success',
      url: `${redirect}?code=c&state=${new URLSearchParams(url.split('?')[1]).get('state')}`,
    }));
    token.mockResolvedValueOnce(
      json({ error: 'invalid_client', error_description: 'AADSTS7000218: secret required' }, 401),
    );
    await expect(client().signIn({ intent: 'login' })).rejects.toMatchObject({ reason: 'AADSTS7000218' });
    token.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(client().signIn({ intent: 'login' })).rejects.toMatchObject({ reason: 'token' });
  });

  const restored = async () => {
    jest
      .mocked(SecureStore.getItemAsync)
      .mockResolvedValue(
        JSON.stringify({ accessToken: 'old', refreshToken: 'refresh', idToken, expiresIn: 60, issuedAt: 1 }),
      );
    const auth = client();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(auth.getState().user?.id).toBe('user-1');
    return auth;
  };

  it('stays signed in when the session cannot be renewed because the phone is offline', async () => {
    const auth = await restored();
    token.mockRejectedValue(new TypeError('Network request failed'));
    await auth.getAccessToken();
    expect(auth.getState().user?.id).toBe('user-1');
  });

  it('signs out when the identity provider refuses to renew the session', async () => {
    const auth = await restored();
    token.mockResolvedValue(json({ error: 'invalid_grant' }, 400));
    expect(await auth.getAccessToken()).toBeNull();
    expect(auth.getState().user).toBeNull();
  });
});
