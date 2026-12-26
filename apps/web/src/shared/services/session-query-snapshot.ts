import {
  bestGoodTimesResponseSchema,
  daySummariesResponseSchema,
  festivalsResponseSchema,
  goodTimesResponseSchema,
  muhurtaActivitiesResponseSchema,
  muhurtaNakshatrasResponseSchema,
  panchangResponseSchema,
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
/** The apps keep the last Panchang longer, so the phone can show it days later without a connection. */
const OFFLINE_MAX_AGE_MS = 7 * 24 * 60 * 60_000;
/**
 * Storage budget (UTF-16 bytes, as browsers count them). Reference data is a few KB and always fits; page data (a
 * Panchang month is the largest, ~0.5 MB) is dropped, largest first, when the total would exceed the budget, and no single
 * page entry may exceed the per-entry limit. sessionStorage holds 5 MB per origin.
 */
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_PAGE_ENTRY_BYTES = 1.5 * 1024 * 1024;
const WRITE_DELAY_MS = 500;

type SnapshotKind = 'reference' | 'page';

/**
 * What a reload may draw at once, before the API answers (stale-while-revalidate):
 * - reference: the per-account data every page needs before it can draw — the tradition list, the account's settings,
 *   its saved locations and the login user info;
 * - page: the Panchang (month, day, Today), upcoming festivals and Good Time results the account last looked at, so a
 *   refresh paints them immediately and refetches them in the background. Good Time searches with free "Other" text are
 *   not written.
 * Each entry must be scoped to the signed-in account and is validated with the API's own schema when it is restored.
 * Birth details (Vedic profiles), Kundali results and anything derived from them are never written.
 */
const SNAPSHOT_QUERIES: readonly {
  kind: SnapshotKind;
  matches: (key: QueryKey, userId: string) => boolean;
  schema: ZodType;
  /** Also kept by the Android and iOS apps after they close. Nothing personal qualifies. */
  offline?: true;
}[] = [
  {
    offline: true,
    kind: 'reference',
    matches: (key, userId) => key[0] === 'traditions' && key[1] === 'list' && ownedBy(key, userId),
    schema: traditionsResponseSchema,
  },
  {
    kind: 'reference',
    matches: (key, userId) => isAccountKey(key, 'settings', userId),
    schema: userSettingsSchema,
  },
  {
    kind: 'reference',
    matches: (key, userId) => isAccountKey(key, 'saved-locations', userId),
    schema: z.array(savedLocationSchema),
  },
  {
    kind: 'reference',
    matches: (key, userId) => isAccountKey(key, 'userinfo', userId),
    schema: userInfoSchema,
  },
  {
    offline: true,
    kind: 'page',
    matches: (key, userId) =>
      key[0] === 'panchang' &&
      (key[1] === 'month' || key[1] === 'date' || key[1] === 'today') &&
      ownedBy(key, userId),
    schema: panchangResponseSchema,
  },
  {
    kind: 'page',
    matches: (key, userId) => key[0] === 'festivals' && key[1] === 'upcoming' && ownedBy(key, userId),
    schema: festivalsResponseSchema,
  },
  {
    kind: 'page',
    matches: (key, userId) =>
      key[0] === 'muhurta' && key[1] === 'good-times' && withoutOtherText(key[2]) && ownedBy(key, userId),
    schema: goodTimesResponseSchema,
  },
  {
    kind: 'page',
    matches: (key, userId) =>
      key[0] === 'muhurta' && key[1] === 'best' && withoutOtherText(key[2]) && ownedBy(key, userId),
    schema: bestGoodTimesResponseSchema,
  },
  {
    kind: 'page',
    matches: (key, userId) =>
      key[0] === 'muhurta' && key[1] === 'day-summaries' && key[5] === null && ownedBy(key, userId),
    schema: daySummariesResponseSchema,
  },
  {
    kind: 'page',
    matches: (key, userId) => key[0] === 'muhurta' && key[1] === 'activities' && ownedBy(key, userId),
    schema: muhurtaActivitiesResponseSchema,
  },
  {
    kind: 'page',
    matches: (key, userId) => key[0] === 'muhurta' && key[1] === 'nakshatras' && ownedBy(key, userId),
    schema: muhurtaNakshatrasResponseSchema,
  },
];

function ownedBy(key: QueryKey, userId: string): boolean {
  return keyScope(key)?.userId === userId;
}

/** Good Time keys hold an object with `otherText`: only searches without free text are written. */
function withoutOtherText(part: unknown): boolean {
  return typeof part === 'object' && part !== null && 'otherText' in part && part.otherText === null;
}

function isAccountKey(key: QueryKey, name: string, userId: string): boolean {
  return key.length === 3 && key[0] === 'auth' && key[1] === name && key[2] === userId;
}

function snapshotEntry(key: QueryKey, userId: string, offline: boolean) {
  return SNAPSHOT_QUERIES.find((entry) => (!offline || entry.offline) && entry.matches(key, userId));
}

function snapshotSchema(key: QueryKey, userId: string, offline: boolean): ZodType | undefined {
  return snapshotEntry(key, userId, offline)?.schema;
}

export interface SnapshotOptions {
  storage?: Storage | undefined;
  /** For storage that outlives the app: only the `offline` entries, for a week. */
  offline?: boolean;
  now?: () => number;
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
 * The Android and iOS apps use `offline` with storage private to the app instead: closing an app ends its session
 * storage, and the last Panchang should still open without a connection. Sign-out and account changes clear it too.
 *
 * Returns a function that stops writing (tests).
 */
export function installSessionQuerySnapshot(
  queryClient: QueryClient,
  auth: Pick<AuthClient, 'getState' | 'subscribe'>,
  { storage = tabStorage(), offline = false, now = Date.now }: SnapshotOptions = {},
): () => void {
  if (!storage) return () => undefined;
  let restoredOwner = restore(queryClient, storage, now(), offline);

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
        query.state.status === 'success' && snapshotSchema(query.queryKey, userId, offline) !== undefined,
      shouldDehydrateMutation: () => false,
    });
    const value = serializeWithinBudget(dehydrated, userId, now());
    if (value === null) {
      remove(storage);
      return;
    }
    try {
      storage.setItem(STORAGE_KEY, value);
    } catch {
      // Quota or storage disabled: drop what is stored (it is out of date now); the next reload simply fetches.
      remove(storage);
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

/**
 * The snapshot as stored, within the storage budget: page entries are dropped, largest first, until it fits; oversized
 * page entries are never written. Null when nothing is left to write.
 */
function serializeWithinBudget(state: DehydratedState, owner: string, savedAt: number): string | null {
  const sized = state.queries.map((query) => ({
    query,
    page: snapshotEntry(query.queryKey, owner, false)?.kind === 'page',
    bytes: JSON.stringify(query).length * 2,
  }));
  let queries = sized.filter((entry) => !entry.page || entry.bytes <= MAX_PAGE_ENTRY_BYTES);
  const byPageSize = [...queries].filter((entry) => entry.page).sort((a, b) => b.bytes - a.bytes);
  for (;;) {
    if (queries.length === 0) return null;
    const snapshot: Snapshot = {
      v: VERSION,
      owner,
      savedAt,
      state: { ...state, queries: queries.map((entry) => entry.query) },
    };
    const value = JSON.stringify(snapshot);
    if (value.length * 2 <= MAX_BYTES) return value;
    const largest = byPageSize.shift();
    if (!largest) return null;
    queries = queries.filter((entry) => entry !== largest);
  }
}

/** Puts valid entries back into the cache, marked stale. Returns their owner, or null when nothing was restored. */
function restore(queryClient: QueryClient, storage: Storage, now: number, offline: boolean): string | null {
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
      now - savedAt > (offline ? OFFLINE_MAX_AGE_MS : MAX_AGE_MS) ||
      !Array.isArray(queries)
    ) {
      remove(storage);
      return null;
    }
    const valid = queries.flatMap((query) => {
      const schema = Array.isArray(query?.queryKey)
        ? snapshotSchema(query.queryKey, owner, offline)
        : undefined;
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
      predicate: (query) => snapshotSchema(query.queryKey, owner, offline) !== undefined,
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
