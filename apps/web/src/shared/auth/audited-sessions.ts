import type { AuditedSessions } from '@myvedicstar/api-client';

const KEY = 'mvs.auth.audited';

/**
 * The account this tab has already registered with `POST /auth/login`, in tab-scoped sessionStorage (never
 * localStorage): the same lifetime as the session tokens beside it, cleared on sign-out. An account id only — no token,
 * name or email. A page reload that restores that account publishes it at once instead of waiting for a second login
 * audit; see `createSessionAudit`.
 */
export function createAuditedSessions(storage: Storage | undefined = tabStorage()): AuditedSessions {
  return {
    has: (userId) => {
      try {
        return storage?.getItem(KEY) === userId;
      } catch {
        return false;
      }
    },
    remember: (userId) => {
      try {
        storage?.setItem(KEY, userId);
      } catch {
        // Storage unavailable: the next reload simply waits for the audit again.
      }
    },
    forget: () => {
      try {
        storage?.removeItem(KEY);
      } catch {
        // ignore
      }
    },
  };
}

function tabStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}
