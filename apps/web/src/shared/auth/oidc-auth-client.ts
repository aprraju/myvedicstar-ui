import { type AuthConfig, entraIssuer, type IdentityProvider } from '@myvedicstar/config';
import {
  ErrorResponse,
  InMemoryWebStorage,
  type OidcMetadata,
  type User,
  UserManager,
  type UserManagerSettings,
  WebStorageStateStore,
} from 'oidc-client-ts';

import type { AuthClient, AuthState, SignInCallbackResult, SignInHost } from './auth-client';
import { replacePage } from './page-navigation';

type OidcConfig = Extract<AuthConfig, { mode: 'oidc' }>;
type EntraConfig = Extract<AuthConfig, { mode: 'entra-external-id' }>;

/** Scopes every session needs: identity (`openid`, `profile`) and a refresh token for renewal without iframes. */
const BASE_SCOPES = ['openid', 'profile', 'email', 'offline_access'];
/** Renew the access token when it has less than this many seconds left. */
const RENEW_BEFORE_EXPIRY_SECONDS = 60;
/**
 * Set by Logout, cleared by the next successful sign-in: that sign-in asks for credentials (`prompt=login`) even though
 * the provider's own session was left in place. A flag only (no token or identity), in localStorage so a reload or a
 * new tab after Logout still asks.
 */
const REAUTHENTICATE_KEY = 'mvs.auth.reauthenticate';
const reauthenticate = {
  get: () => {
    try {
      return window.localStorage.getItem(REAUTHENTICATE_KEY) === 'true';
    } catch {
      return false;
    }
  },
  set: (value: boolean) => {
    try {
      if (value) window.localStorage.setItem(REAUTHENTICATE_KEY, 'true');
      else window.localStorage.removeItem(REAUTHENTICATE_KEY);
    } catch {
      // Storage unavailable (private mode): sign-in then follows the provider session.
    }
  },
};
/**
 * The provider's public endpoint list (its discovery document), kept for this tab so the return from sign-in does not
 * download it a second time. No token, user or secret is in it. A stored copy is used only for the same provider and
 * for a short time, so a change at the provider is picked up.
 */
const METADATA_KEY = 'mvs.auth.metadata';
const METADATA_LIFETIME_MS = 60 * 60 * 1000;
const metadataCache = {
  get(authority: string): Partial<OidcMetadata> | undefined {
    try {
      const stored = JSON.parse(window.sessionStorage.getItem(METADATA_KEY) ?? 'null') as {
        authority?: unknown;
        savedAt?: unknown;
        metadata?: Partial<OidcMetadata>;
      } | null;
      if (stored?.authority !== authority || typeof stored.savedAt !== 'number') return undefined;
      const age = Date.now() - stored.savedAt;
      if (age < 0 || age > METADATA_LIFETIME_MS) return undefined;
      const { metadata } = stored;
      return metadata?.issuer && metadata.authorization_endpoint && metadata.token_endpoint
        ? metadata
        : undefined;
    } catch {
      return undefined;
    }
  },
  set(authority: string, metadata: Partial<OidcMetadata>) {
    try {
      window.sessionStorage.setItem(
        METADATA_KEY,
        JSON.stringify({ authority, savedAt: Date.now(), metadata }),
      );
    } catch {
      // Storage unavailable: the return from sign-in downloads it again.
    }
  },
};
const CANCELLED_ERRORS = new Set([
  'access_denied',
  'user_cancelled',
  'consent_required',
  'interaction_required',
]);

interface OidcClientSettings {
  /** OpenID Connect issuer; discovery is read from `<authority>/.well-known/openid-configuration`. */
  authority: string;
  clientId: string;
  scopes: readonly string[];
  redirectUri: string;
  postLogoutRedirectUri: string;
  tokenStorage: 'session' | 'memory';
  providers: readonly IdentityProvider[];
  providerParams: Partial<Record<IdentityProvider, Record<string, string>>>;
  registerParams: Record<string, string>;
}

/** Generic OpenID Connect provider (`auth.mode = "oidc"`); redirect paths are resolved against the app's origin. */
export function createOidcAuthClient(config: OidcConfig, origin: string): AuthClient {
  return createClient({
    authority: config.authority,
    clientId: config.clientId,
    scopes: config.scopes,
    redirectUri: new URL(config.redirectPath, origin).toString(),
    postLogoutRedirectUri: new URL(config.postLogoutRedirectPath, origin).toString(),
    tokenStorage: config.tokenStorage,
    providers: config.providers,
    providerParams: config.providerParams,
    registerParams: config.registerParams,
  });
}

/**
 * Microsoft Entra External ID (`auth.mode = "entra-external-id"`): full-page redirect to the Entra-hosted sign-in,
 * sign-up (`prompt=create`: email verification, password, attributes) and password-reset pages. Tokens are kept in
 * tab-scoped sessionStorage, so a page refresh keeps the user signed in until they log out (never localStorage; closing
 * the tab ends the session). Entra External ID is a compliant OpenID Connect provider — see
 * docs/security/authentication.md. In the Android and iOS apps, `host` replaces the browser tab.
 */
export function createEntraAuthClient(config: EntraConfig, host?: SignInHost): AuthClient {
  const settings: OidcClientSettings = {
    authority: entraIssuer(config),
    clientId: config.clientId,
    scopes: config.apiScopes,
    redirectUri: config.redirectUri,
    postLogoutRedirectUri: config.postLogoutRedirectUri,
    tokenStorage: 'session',
    providers: config.providers,
    providerParams: {},
    registerParams: { prompt: 'create' },
  };
  return createClient(settings, host);
}

/**
 * OpenID Connect client (authorization code + PKCE, public client) built on `oidc-client-ts`.
 *
 * - Tokens: memory or sessionStorage (tab-scoped), per settings — never localStorage or cookies.
 * - Transient redirect state (PKCE verifier, `state`, `returnTo`) lives in sessionStorage for one redirect only.
 * - Refresh tokens (`offline_access`): `getAccessToken()` redeems the refresh token at the token endpoint whenever the
 *   access token has expired or is about to, and a timer renews it shortly before expiry. No hidden iframes, so no
 *   `frame-src` CSP exception. A rejected refresh token ends the session.
 */
function createClient(settings: OidcClientSettings, host?: SignInHost): AuthClient {
  const tabStorage = window.sessionStorage;
  const metadata = host ? undefined : metadataCache.get(settings.authority);
  const options: UserManagerSettings = {
    authority: settings.authority,
    ...(metadata ? { metadata } : {}),
    client_id: settings.clientId,
    redirect_uri: settings.redirectUri,
    post_logout_redirect_uri: settings.postLogoutRedirectUri,
    response_type: 'code',
    scope: [...new Set([...(host?.baseScopes ?? BASE_SCOPES), ...settings.scopes])].join(' '),
    userStore:
      host?.userStore ??
      new WebStorageStateStore({
        store: settings.tokenStorage === 'session' ? tabStorage : new InMemoryWebStorage(),
      }),
    stateStore: host?.stateStore ?? new WebStorageStateStore({ store: tabStorage }),
    // A phone wakes with an expired token and often no connection yet: there, only a request renews it.
    automaticSilentRenew: !host,
    accessTokenExpiringNotificationTimeInSeconds: RENEW_BEFORE_EXPIRY_SECONDS,
    monitorSession: false,
    loadUserInfo: false,
  };
  const manager = host ? new UserManager(options, host.navigator) : new UserManager(options);

  let state: AuthState = { status: 'loading', user: null };
  let sessionRejected = false;
  let signingOut = false;
  const listeners = new Set<() => void>();
  /** The apps stay signed in while offline with an expired token; the next request renews it. */
  const usable = (user: User) => !user.expired || (host !== undefined && !!user.refresh_token);
  const publish = (user: User | null) => {
    state = {
      status: 'ready',
      user: !sessionRejected && user && usable(user) ? toAuthUser(user) : null,
      ...(sessionRejected ? { signInError: 'failed' as const } : {}),
    };
    listeners.forEach((listener) => listener());
  };
  const endSession = async (rejected = false) => {
    sessionRejected = rejected;
    // Publish before asynchronous storage removal, so a route cannot redirect during cleanup.
    publish(null);
    await manager.removeUser();
    publish(null);
  };

  /** One refresh at a time: concurrent API calls share the same token request. */
  let refreshing: Promise<User | null> | null = null;
  const refresh = () =>
    (refreshing ??= manager
      .signinSilent() // with a refresh token this is the refresh_token grant (no iframe)
      .catch(async (error: unknown) => {
        if (error instanceof TypeError) return null; // offline: keep the session, the request fails normally
        await endSession(true); // refresh token expired or revoked
        return null;
      })
      .finally(() => {
        refreshing = null;
      }));

  manager.events.addUserLoaded((user) => publish(user));
  manager.events.addUserUnloaded(() => publish(null));
  manager.events.addSilentRenewError(() => void endSession(true));
  // A session restored after a page refresh may hold an expired access token: renew it with the refresh token before
  // publishing it. If the refresh token has expired too, the stored session is dropped quietly (signed out, no error),
  // so protected pages simply sign in again; offline, it is kept and requests fail normally.
  const restore = async (user: User | null) => {
    if (!user?.expired || !user.refresh_token) return user;
    try {
      return await manager.signinSilent();
    } catch (error) {
      if (error instanceof TypeError) return user;
      await manager.removeUser();
      return null;
    }
  };
  // Sign-in, logout or a renewal may settle the state first; a late restore must not overwrite it.
  const publishRestored = (user: User | null) => {
    if (state.status === 'loading') publish(user);
  };
  void manager
    .getUser()
    .then(restore)
    .then(publishRestored, () => publishRestored(null));

  /** Downloads the endpoint list once and keeps it for the return page. A failure is left to the sign-in itself. */
  let remembering: Promise<void> | undefined;
  const rememberMetadata = () =>
    (remembering ??=
      host || metadata
        ? Promise.resolve()
        : manager.metadataService.getMetadata().then(
            (loaded) => metadataCache.set(settings.authority, loaded),
            () => {
              remembering = undefined;
            },
          ));

  return {
    enabled: true,
    providers: settings.providers,
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async getAccessToken() {
      if (sessionRejected) return null;
      const user = await manager.getUser();
      if (!user || sessionRejected) return null;
      const expiring = user.expired || (user.expires_in ?? 0) < RENEW_BEFORE_EXPIRY_SECONDS;
      if (!expiring) return user.access_token;
      if (!user.refresh_token) {
        if (user.expired) await endSession(true);
        return user.expired ? null : user.access_token;
      }
      const renewed = await refresh();
      return renewed && !renewed.expired ? renewed.access_token : null;
    },
    async signIn({ returnTo, intent, provider, loginHint }) {
      // Signing out of a protected page makes it ask for sign-in while the page is being replaced. That request must
      // not win the race and open the provider's page.
      if (state.user || signingOut) return;
      sessionRejected = false;
      publish(null);
      // Already downloaded or on its way: this waits for the same request that the redirect needs.
      await rememberMetadata();
      await manager.signinRedirect({
        state: { returnTo },
        ...(loginHint ? { login_hint: loginHint } : {}),
        extraQueryParams: {
          ...(provider ? settings.providerParams[provider] : {}),
          // After Logout, ask for credentials rather than reusing the provider session (Register has its own prompt).
          ...(intent === 'register'
            ? settings.registerParams
            : reauthenticate.get()
              ? { prompt: 'login' }
              : {}),
        },
      });
    },
    async completeSignIn(): Promise<SignInCallbackResult> {
      try {
        const user = await manager.signinRedirectCallback();
        reauthenticate.set(false);
        sessionRejected = false;
        publish(user);
        return { ok: true, returnTo: readReturnTo(user.state) };
      } catch (error) {
        const returnTo = error instanceof ErrorResponse ? readReturnTo(error.state) : undefined;
        if (error instanceof ErrorResponse && CANCELLED_ERRORS.has(error.error ?? '')) {
          return { ok: false, reason: 'cancelled', returnTo };
        }
        if (error instanceof TypeError) return { ok: false, reason: 'network', returnTo };
        return { ok: false, reason: 'failed', returnTo };
      }
    },
    async signOut() {
      // Silent logout: no provider end-session page (Entra shows "Pick an account" or "Hang on a moment… sign you
      // out"). The tokens (memory only) and any leftover redirect state are cleared and the post-logout page opens;
      // the next sign-in asks for credentials, so the provider session left in place is never reused silently.
      signingOut = true;
      reauthenticate.set(true);
      try {
        await endSession();
      } catch (error) {
        signingOut = false; // Still on this page, so Login must work.
        throw error;
      }
      await manager.clearStaleState().catch(() => undefined);
      if (host) host.onSignedOut();
      else replacePage(settings.postLogoutRedirectUri);
    },
    handleUnauthorized() {
      void endSession(true);
    },
  };
}

function toAuthUser(user: User) {
  const name = user.profile.name ?? user.profile.given_name;
  const emails = user.profile.emails;
  const email = [
    user.profile.email,
    ...(Array.isArray(emails) ? emails : []),
    user.profile.preferred_username,
  ].find((value): value is string => typeof value === 'string' && /^[^\s@]+@[^\s@]+$/.test(value.trim()));
  return {
    id: user.profile.sub,
    displayName: typeof name === 'string' ? name : undefined,
    ...(typeof email === 'string' && email.trim() ? { email: email.trim() } : {}),
  };
}

function readReturnTo(state: unknown): string | undefined {
  if (typeof state === 'object' && state !== null && 'returnTo' in state) {
    const value = (state as { returnTo: unknown }).returnTo;
    return typeof value === 'string' ? value : undefined;
  }
  return undefined;
}
