import {
  savedLocationSchema,
  traditionsResponseSchema,
  userInfoSchema,
  userSettingsSchema,
} from '@myvedicstar/contracts';
import { keyScope, removeUserCache } from '@myvedicstar/query-cache';
import {
  dehydrate,
  type DehydratedState,
  hydrate,
  type Query,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { z, type ZodType } from 'zod';

import type { AuthClient } from '../auth/auth-client';

const STORAGE_KEY = 'mvs.query.session';
const VERSION = 1;
/** A snapshot older than this is ignored: a reload long after the tab was last used fetches everything afresh. */
const MAX_AGE_MS = 12 * 60 * 60_000;
/** Reference data is a few KB; anything far larger is not what this snapshot is for, so it is not written. */
const MAX_BYTES = 256 * 1024;
const WRITE_DELAY_MS = 500;

/**
 * The small per-account reference data every page needs before it can draw: the tradition list, the account's settings,
 * its saved locations and the login user info. Each entry is validated with the API's own schema when it is restored.
 * Birth details (Vedic profiles), Kundali results and other calculations are never written.
 */
const SNAPSHOT_QUERIES: readonly { matches: (key: QueryKey, userId: string) => boolean; schema: ZodType }[] =
  [
    {
      matches: (key, userId) =>
        key[0] === 'traditions' && key[1] === 'list' && keyScope(key)?.userId === userId,
      schema: traditionsResponseSchema,
    },
    { matches: (key, userId) => isAccountKey(key, 'settings', userId), schema: userSettingsSchema },
    {
      matches: (key, userId) => isAccountKey(key, 'saved-locations', userId),
      schema: z.array(savedLocationSchema),
    },
    { matches: (key, userId) => isAccountKey(key, 'userinfo', userId), schema: userInfoSchema },
  ];

function isAccountKey(key: QueryKey, name: string, userId: string): boolean {
  return key.length === 3 && key[0] === 'auth' && key[1] === name && key[2] === userId;
}

function snapshotSchema(key: QueryKey, userId: string): ZodType | undefined {
  return SNAPSHOT_QUERIES.find((entry) => entry.matches(key, userId))?.schema;
}

interface Snapshot {
  v: typeof VERSION;
  /** The account the entries belong to; every entry's key is scoped to it. */
  owner: string;
  savedAt: number;
  state: DehydratedState;
}

/**
 * Stale-while-revalidate across page reloads for the signed-in account's reference data, in tab-scoped sessionStorage
 * (never localStorage — the same lifetime as the session tokens, gone when the tab closes).
 *
 * - Restore (synchronous, before the first render): valid entries are put back into the query cache and marked stale,
 *   so a reload draws with them immediately and every page that uses them refetches in the background.
 * - Ownership: entries are keyed by account. Once the session settles, an account other than the snapshot's owner (or
 *   no account) removes the owner's entries from memory and the snapshot from storage.
 * - Write: only while an account is signed in, only that account's entries; signing out clears it.
 *
 * Returns a function that stops writing (tests).
 */
export function installSessionQuerySnapshot(
  queryClient: QueryClient,
  auth: Pick<AuthClient, 'getState' | 'subscribe'>,
  storage: Storage | undefined = tabStorage(),
  now: () => number = Date.now,
): () => void {
  if (!storage) return () => undefined;
  let restoredOwner = restore(queryClient, storage, now());

  let timer: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    timer = undefined;
    const state = auth.getState();
    if (state.status === 'loading') return; // the session is still being restored: keep what is stored
    const userId = state.user?.id;
    if (!userId) {
      remove(storage);
      return;
    }
    const dehydrated = dehydrate(queryClient, {
      shouldDehydrateQuery: (query: Query) =>
        query.state.status === 'success' && snapshotSchema(query.queryKey, userId) !== undefined,
      shouldDehydrateMutation: () => false,
    });
    if (dehydrated.queries.length === 0) {
      remove(storage);
      return;
    }
    const snapshot: Snapshot = { v: VERSION, owner: userId, savedAt: now(), state: dehydrated };
    const value = JSON.stringify(snapshot);
    if (value.length * 2 > MAX_BYTES) {
      remove(storage);
      return;
    }
    try {
      storage.setItem(STORAGE_KEY, value);
    } catch {
      // Quota or storage disabled: the next reload simply fetches.
    }
  };
  const schedule = () => {
    timer ??= setTimeout(write, WRITE_DELAY_MS);
  };
  const flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    write();
  };

  const settle = () => {
    const state = auth.getState();
    if (state.status === 'loading') return;
    const userId = state.user?.id ?? null;
    if (restoredOwner !== null && restoredOwner !== userId) {
      // Restored for an account that is not (or no longer) signed in here: drop it from memory and storage.
      void removeUserCache(queryClient, restoredOwner);
      remove(storage);
    }
    restoredOwner = null;
    if (!userId) remove(storage);
    else schedule();
  };
  const unsubscribeAuth = auth.subscribe(settle);
  settle();
  const unsubscribeCache = queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' || event.type === 'removed') schedule();
  });
  window.addEventListener('pagehide', flush);

  return () => {
    unsubscribeAuth();
    unsubscribeCache();
    window.removeEventListener('pagehide', flush);
    if (timer !== undefined) clearTimeout(timer);
  };
}

/** Puts valid entries back into the cache, marked stale. Returns their owner, or null when nothing was restored. */
function restore(queryClient: QueryClient, storage: Storage, now: number): string | null {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const snapshot = JSON.parse(raw) as Partial<Snapshot> | null;
    const owner = snapshot?.owner;
    const savedAt = snapshot?.savedAt;
    const queries = snapshot?.state?.queries;
    if (
      snapshot?.v !== VERSION ||
      typeof owner !== 'string' ||
      !owner ||
      typeof savedAt !== 'number' ||
      savedAt > now ||
      now - savedAt > MAX_AGE_MS ||
      !Array.isArray(queries)
    ) {
      remove(storage);
      return null;
    }
    const valid = queries.flatMap((query) => {
      const schema = Array.isArray(query?.queryKey) ? snapshotSchema(query.queryKey, owner) : undefined;
      if (!schema || query.state?.status !== 'success') return [];
      const parsed = schema.safeParse(query.state.data);
      return parsed.success ? [{ ...query, state: { ...query.state, data: parsed.data } }] : [];
    });
    if (valid.length === 0) {
      remove(storage);
      return null;
    }
    hydrate(queryClient, { mutations: [], queries: valid });
    // Stale-while-revalidate: draw with the restored values, refetch when a page uses them.
    void queryClient.invalidateQueries({
      predicate: (query) => snapshotSchema(query.queryKey, owner) !== undefined,
      refetchType: 'none',
    });
    return owner;
  } catch {
    remove(storage);
    return null;
  }
}

function remove(storage: Storage): void {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function tabStorage(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}
