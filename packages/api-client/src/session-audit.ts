import type { UserInfo } from '@myvedicstar/contracts';

import type { ApiClient } from './client';

interface SessionClient {
  getState(): { status: 'loading' | 'ready'; user: { id: string } | null };
  subscribe(listener: () => void): () => void;
}

/**
 * Remembers which account this browser tab has already registered with `POST /auth/login`, so a page reload that
 * restores the same session does not hold the whole app behind that request again. Holds an account id only (no
 * token); the web app keeps it in tab-scoped sessionStorage next to the session itself.
 */
export interface AuditedSessions {
  has(userId: string): boolean;
  remember(userId: string): void;
  forget(): void;
}

/**
 * Register/audit the account before publishing it to consumers that read account-owned data. The login response is the
 * user's info for the session: `onLogin` receives it before the account is published (e.g. to seed the query cache).
 *
 * With `auditedSessions`, an account this tab has already registered (a page reload restoring the same session) is
 * published at once: the login audit still runs, in the background, in parallel with the page's own requests. A new
 * sign-in, a different account, or an account whose earlier audit failed is still held back until the audit completes.
 */
export function createSessionAudit<T extends SessionClient>(
  client: T,
  api: ApiClient,
  reportFailure: (operation: 'login' | 'logout') => void,
  onLogin?: (userId: string, userInfo: UserInfo) => void,
  auditedSessions?: AuditedSessions,
) {
  type State = ReturnType<T['getState']>;
  let state = client.getState() as State;
  let accountId: string | null = null;
  let generation = 0;
  let registering = false;
  let login: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = () => {
    state = (registering ? { status: 'loading', user: null } : client.getState()) as State;
    listeners.forEach((listener) => listener());
  };
  const changed = () => {
    const next = client.getState();
    if (next.status === 'loading') {
      publish();
      return;
    }
    const id = next.user?.id ?? null;
    if (id !== accountId) {
      accountId = id;
      const currentGeneration = ++generation;
      // Already registered by this tab: publish now; the audit below runs alongside the page's requests.
      registering = id !== null && !auditedSessions?.has(id);
      if (!id) auditedSessions?.forget();
      if (id)
        login = api.auth
          .login()
          .then((userInfo) => {
            if (generation !== currentGeneration) return;
            auditedSessions?.remember(id);
            onLogin?.(id, userInfo);
          })
          .catch(() => reportFailure('login'))
          .finally(() => {
            if (generation === currentGeneration) {
              registering = false;
              publish();
            }
          });
    }
    publish();
  };
  client.subscribe(changed);
  changed();
  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    waitForLogin: () => login,
    auditLogout: async () => {
      await login;
      if (client.getState().user) {
        try {
          await api.auth.logout();
        } catch {
          reportFailure('logout');
        }
      }
    },
  };
}
