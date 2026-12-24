import { KeychainAccess, SecureStorage } from '@aparajita/capacitor-secure-storage';
import { Browser } from '@capacitor/browser';
import type { INavigator, StateStore } from 'oidc-client-ts';

import { SignInCancelled, type SignInHost } from '../auth/auth-client';
import { replacePage } from '../auth/page-navigation';
import { routes } from '../routing/paths';

/** Registered in Entra for MyVedicStar-Mobile; the native projects route this scheme to the app. */
const REDIRECT_PREFIX = 'myvedicstar://auth/callback';
/** The parameters an OpenID Connect provider returns; anything else in the link is dropped. */
const CALLBACK_PARAMS = ['code', 'state', 'session_state', 'iss', 'error', 'error_description'];
/** Closing the browser and returning through the link arrive separately and in either order. */
const RETURN_GRACE_MS = 1500;

/**
 * The page that completes sign-in, for the link the system browser opened, or null for any other link. It is the same
 * `/auth/callback` page the web uses, so everything after the redirect is shared.
 */
export function signInCallbackPath(link: string): string | null {
  const [address, query = ''] = link.split('?', 2);
  if (address !== REDIRECT_PREFIX) return null;
  const given = new URLSearchParams(query.split('#')[0]);
  const kept = new URLSearchParams();
  for (const name of CALLBACK_PARAMS) {
    const value = given.get(name);
    if (value !== null) kept.set(name, value);
  }
  return `${routes.authCallback}?${kept.toString()}`;
}

/**
 * The same for the link that started the app: Android may have stopped it while the browser was in front. Null unless
 * that sign-in is still waiting for its answer, because Android repeats the link when the app is reopened later.
 */
export async function launchCallbackPath(link: string): Promise<string | null> {
  const path = signInCallbackPath(link);
  const state = path && new URLSearchParams(path.split('?')[1]).get('state');
  return state && (await requestStore.get(state)) !== null ? path : null;
}

/** Storage encrypted by the phone: Android Keystore or iOS Keychain, never copied to another device. */
function secureStore(prefix: string): StateStore {
  const ready = SecureStorage.setDefaultKeychainAccess(KeychainAccess.afterFirstUnlockThisDeviceOnly);
  const read = async (key: string) => {
    await ready;
    const value = await SecureStorage.get(prefix + key, false);
    return typeof value === 'string' ? value : null;
  };
  return {
    get: read,
    async set(key, value) {
      await ready;
      await SecureStorage.set(prefix + key, value, false);
    },
    async remove(key) {
      const value = await read(key);
      if (value !== null) await SecureStorage.remove(prefix + key);
      return value;
    },
    async getAllKeys() {
      await ready;
      const keys = await SecureStorage.keys();
      return keys.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
    },
  };
}

/** Sign-ins in progress. In secure storage too: Android may stop the app while the browser is in front. */
const requestStore = secureStore('request.');

/** Opens the provider's page in the system browser, because Google refuses to sign anyone in inside an app's web view. */
const systemBrowser: INavigator = {
  prepare: async () => ({
    // Never resolves: the link back to the app replaces the page (native-app.ts), as the redirect does on the web.
    navigate: ({ url }) =>
      new Promise((_, reject) => {
        void Browser.addListener('browserFinished', () => {
          setTimeout(() => reject(new SignInCancelled()), RETURN_GRACE_MS);
        }).then(() => Browser.open({ url }).catch(reject));
      }),
    close: () => void Browser.removeAllListeners(),
  }),
  callback: async () => undefined,
};

export function createNativeSignInHost(): SignInHost {
  return {
    // The scopes MyVedicStar-Mobile has consent for.
    baseScopes: ['openid', 'profile', 'offline_access'],
    userStore: secureStore('session.'),
    stateStore: requestStore,
    navigator: systemBrowser,
    onSignedOut: () => replacePage(routes.home),
  };
}
