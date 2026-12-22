import { isApiError } from '@myvedicstar/api-client';
import type { VedicProfileSummary } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useAuth } from '../../shared/auth/useAuth';
import { useServices } from '../../shared/services/ServicesContext';

/**
 * Where the profile list stands. `empty` is deliberately its own success value: the zero-profile prompt must never be
 * shown because a request failed (KUN-02), so 401/403/5xx resolve to `error`, never to an empty array.
 */
type KundaliListStatus = 'loading' | 'ready' | 'empty' | 'error';

export interface KundaliProfileState {
  status: KundaliListStatus;
  summaries: readonly VedicProfileSummary[];
  errorKind: string | null;
  reload: () => Promise<void>;
}

function errorKind(error: unknown): string {
  return isApiError(error) ? error.kind : 'unknown';
}

/**
 * Reads the owned Astro Profile summaries for the Kundali shell. The server returns only the caller's rows, so there is
 * no client-side owner filtering (KUN-01). Nothing here computes astrological values or calls the calculation engine.
 *
 * `options.enabled` is false while the profile id in the URL is still unknown, so the shell does not fire a request it
 * cannot use. It becomes true when a caller needs the list to validate a selection.
 */
export function useKundaliProfile({ enabled = true }: { enabled?: boolean } = {}): KundaliProfileState {
  const { api } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const query = useQuery({
    // Keyed by the signed-in account, so one account's list is never shown to another.
    queryKey: ['kundali', 'profiles', userId ?? 'anonymous'] as const,
    queryFn: () => api.vedicProfiles.list(),
    enabled,
    // A revisit shows the list it already has at once and confirms it in the background: profiles are added and
    // removed on another page, so a cached list is never trusted without asking again.
    staleTime: 0,
  });
  const { refetch } = query;
  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  if (!enabled) return { status: 'ready', summaries: [], errorKind: null, reload };
  if (query.data !== undefined) {
    // An empty array is a real answer; a failure never reaches this branch.
    return {
      status: query.data.length === 0 ? 'empty' : 'ready',
      summaries: query.data,
      errorKind: null,
      reload,
    };
  }
  if (query.isError && !query.isFetching)
    return { status: 'error', summaries: [], errorKind: errorKind(query.error), reload };
  return { status: 'loading', summaries: [], errorKind: null, reload };
}
