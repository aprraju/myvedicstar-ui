import { type AuthConfig, entraIssuer, type IdentityProvider } from '@myvedicstar/config';
import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';

export interface AuthUser {
  id: string;
  displayName?: string | undefined;
}

export interface AuthState {
  status: 'loading' | 'ready';
  user: AuthUser | null;
}

export interface SignInRequest {
  intent: 'login' | 'register';
  provider?: IdentityProvider | undefined;
  loginHint?: string | undefined;
}

export class SignInCancelled extends Error {
  constructor() {
    super('Sign-in cancelled');
    this.name = 'SignInCancelled';
  }
}

/** Sign-in did not complete. `reason` is a short code that is safe to show, never the provider's text or a token. */
export class SignInFailed extends Error {
  constructor(readonly reason: string) {
    super(`Sign-in failed: ${reason}`);
    this.name = 'SignInFailed';
  }
}

/** Entra's own code (AADSTS…) when its description has one, else the OAuth error name, e.g. `access_denied`. */
function reasonOf(error: string | undefined, description: string | undefined): string {
  const code = /AADSTS\d+/.exec(description ?? '')?.[0];
  return code ?? (/^[a-z_]{1,40}$/.test(error ?? '') ? (error as string) : 'unknown');
}

/** Runs one step of sign-in; a failure says which step it was, or the provider's code when the provider refused. */
async function step<T>(name: 'discovery' | 'token' | 'storage', run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw new SignInFailed(
      error instanceof AuthSession.TokenError ? reasonOf(error.code, error.description) : name,
    );
  }
}

/**
 * Mobile authentication boundary. The OIDC implementation uses the system browser (authorization code + PKCE via
 * expo-auth-session) and keeps tokens only in expo-secure-store (iOS Keychain / Android Keystore) — never in
 * AsyncStorage, never logged.
 */
export interface AuthClient {
  readonly enabled: boolean;
  readonly providers: readonly IdentityProvider[];
  getState(): AuthState;
  subscribe(listener: () => void): () => void;
  getAccessToken(): Promise<string | null>;
  /** Resolves when signed in; rejects with SignInCancelled if the user closes the browser. */
  signIn(request: SignInRequest): Promise<void>;
  signOut(): Promise<void>;
  handleUnauthorized(): void;
}

function createStore(initial: AuthState) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: AuthState) {
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function createDisabledAuthClient(): AuthClient {
  const state: AuthState = { status: 'ready', user: null };
  return {
    enabled: false,
    providers: [],
    getState: () => state,
    subscribe: () => () => undefined,
    getAccessToken: async () => null,
    signIn: async () => undefined,
    signOut: async () => undefined,
    handleUnauthorized: () => undefined,
  };
}

/** `auth.mode = "mock"` (local/test only, enforced by the config schema) and unit tests. */
export function createInMemoryAuthClient(
  options: { providers?: readonly IdentityProvider[]; user?: AuthUser | null } = {},
): AuthClient & { requests: SignInRequest[] } {
  const store = createStore({ status: 'ready', user: options.user ?? null });
  const requests: SignInRequest[] = [];
  return {
    enabled: true,
    providers: options.providers ?? ['email', 'google'],
    requests,
    getState: store.get,
    subscribe: store.subscribe,
    getAccessToken: async () => (store.get().user ? 'mock-access-token' : null),
    signIn: async (request) => {
      requests.push(request);
      store.set({ status: 'ready', user: { id: 'mock-user', displayName: 'Test User' } });
    },
    signOut: async () => store.set({ status: 'ready', user: null }),
    handleUnauthorized: () => store.set({ status: 'ready', user: null }),
  };
}

export function createAuthClient(config: AuthConfig): AuthClient {
  switch (config.mode) {
    case 'disabled':
      return createDisabledAuthClient();
    case 'mock':
      return createInMemoryAuthClient({ providers: config.providers });
    case 'oidc':
      return createExpoOidcAuthClient(config);
    case 'entra-external-id':
      // Entra External ID is a standard OpenID Connect provider (and Microsoft ships no MSAL for React Native/Expo),
      // so the same system-browser PKCE client is used against its issuer (see
      // docs/security/authentication.md). Configure the MyVedicStar-Mobile client ID, not the web one.
      return createExpoOidcAuthClient({
        mode: 'oidc',
        authority: entraIssuer(config),
        clientId: config.clientId,
        scopes: config.apiScopes,
        redirectPath: '/auth/callback',
        postLogoutRedirectPath: '/',
        providers: config.providers,
        tokenStorage: 'session',
        // Opens Google at once instead of Microsoft's page. Case matters: Entra refuses "google", ignores "google.com".
        providerParams: { google: { domain_hint: 'Google' } },
        registerParams: { prompt: 'create' },
      });
  }
}

/** Registered in Entra, which accepts only this exact address; `scheme` in app.config.ts brings it back to the app. */
const REDIRECT_URI = 'myvedicstar://auth/callback';
const TOKEN_KEY = 'mvs.auth.tokens';
const BASE_SCOPES = ['openid', 'profile', 'offline_access'];

type OidcConfig = Extract<AuthConfig, { mode: 'oidc' }>;

/** OIDC (authorization code + PKCE) with the system browser; tokens in secure storage; refresh-token renewal. */
export function createExpoOidcAuthClient(config: OidcConfig): AuthClient {
  const store = createStore({ status: 'loading', user: null });
  const redirectUri = REDIRECT_URI;
  const scopes = [...new Set([...BASE_SCOPES, ...config.scopes])];
  let discovery: AuthSession.DiscoveryDocument | null = null;
  let tokens: AuthSession.TokenResponse | null = null;

  const getDiscovery = async () => (discovery ??= await AuthSession.fetchDiscoveryAsync(config.authority));

  const save = async (next: AuthSession.TokenResponse | null) => {
    tokens = next;
    if (next) {
      await SecureStore.setItemAsync(TOKEN_KEY, JSON.stringify(next.getRequestConfig()), {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
    store.set({ status: 'ready', user: next ? userFromIdToken(next.idToken) : null });
  };

  void (async () => {
    try {
      const raw = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!raw) return store.set({ status: 'ready', user: null });
      tokens = new AuthSession.TokenResponse(JSON.parse(raw) as AuthSession.TokenResponseConfig);
      store.set({ status: 'ready', user: userFromIdToken(tokens.idToken) });
    } catch {
      await save(null);
    }
  })();

  return {
    enabled: true,
    providers: config.providers,
    getState: store.get,
    subscribe: store.subscribe,
    async getAccessToken() {
      if (!tokens) return null;
      if (!tokens.shouldRefresh()) return tokens.accessToken;
      if (!tokens.refreshToken) {
        await save(null);
        return null;
      }
      try {
        const refreshed = await tokens.refreshAsync(
          { clientId: config.clientId, scopes },
          await getDiscovery(),
        );
        await save(refreshed);
        return refreshed.accessToken;
      } catch (error) {
        // Only the identity provider's refusal ends the session. Offline or a timeout keeps it for the next try.
        if (!(error instanceof AuthSession.TokenError)) return tokens?.accessToken ?? null;
        await save(null);
        return null;
      }
    },
    async signIn({ intent, provider, loginHint }) {
      const request = new AuthSession.AuthRequest({
        clientId: config.clientId,
        redirectUri,
        scopes,
        usePKCE: true,
        responseType: AuthSession.ResponseType.Code,
        extraParams: {
          ...(provider ? config.providerParams[provider] : {}),
          // A new Google user is signed up on the way back; `prompt=create` would ask for an email and password.
          ...(intent === 'register' && (!provider || provider === 'email') ? config.registerParams : {}),
          ...(loginHint ? { login_hint: loginHint } : {}),
        },
      });
      const result = await request.promptAsync(await step('discovery', getDiscovery));
      if (result.type === 'cancel' || result.type === 'dismiss') throw new SignInCancelled();
      if (result.type === 'error')
        throw new SignInFailed(
          reasonOf(result.params.error ?? result.error?.code, result.params.error_description),
        );
      const verifier = request.codeVerifier;
      if (result.type !== 'success' || !verifier) throw new SignInFailed(result.type);
      const exchanged = await step('token', async () =>
        AuthSession.exchangeCodeAsync(
          {
            clientId: config.clientId,
            code: result.params.code ?? '',
            redirectUri,
            extraParams: { code_verifier: verifier },
          },
          await getDiscovery(),
        ),
      );
      await step('storage', () => save(exchanged));
    },
    async signOut() {
      const current = tokens;
      await save(null);
      const revocationEndpoint = discovery?.revocationEndpoint;
      if (current?.refreshToken && revocationEndpoint) {
        await AuthSession.revokeAsync(
          { clientId: config.clientId, token: current.refreshToken },
          { revocationEndpoint },
        ).catch(() => undefined);
      }
    },
    handleUnauthorized() {
      void save(null);
    },
  };
}

/** Display name and subject from the ID token payload (already validated by the token endpoint over TLS). */
export function userFromIdToken(idToken: string | undefined): AuthUser | null {
  if (!idToken) return null;
  try {
    const payload = idToken.split('.')[1] ?? '';
    const json = JSON.parse(globalThis.atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as Record<
      string,
      unknown
    >;
    const name = json.name ?? json.given_name;
    return typeof json.sub === 'string'
      ? { id: json.sub, displayName: typeof name === 'string' ? name : undefined }
      : null;
  } catch {
    return null;
  }
}
