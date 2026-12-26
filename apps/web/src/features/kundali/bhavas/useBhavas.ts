import { isApiError, queryKeys } from '@myvedicstar/api-client';
import type { KundaliBhavas } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

export interface BhavasState {
  status: 'loading' | 'ready' | 'error';
  /** The payload exactly as the API returned it; nothing here computes or repairs a value. */
  section: KundaliBhavas | null;
  errorKind: string | null;
  reload: () => void;
}

/** Reads the bhavas section for one owned Astro Profile. Keyed by user and profile, like every Kundali section. */
export function useBhavas(profileId: string | null): BhavasState {
  const { api, config } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: queryKeys.kundali.bhavas(userId ?? 'anonymous', profileId ?? 'none'),
    queryFn: ({ signal }) => api.kundali.bhavas(profileId as string, { signal }),
    enabled: profileId !== null && userId !== null && config !== undefined,
  });

  const reload = () => void query.refetch();
  if (profileId === null || userId === null) {
    return { status: 'loading', section: null, errorKind: null, reload: () => undefined };
  }
  if (query.isPending) return { status: 'loading', section: null, errorKind: null, reload };
  if (hasBlockingError(query)) {
    return {
      status: 'error',
      section: null,
      errorKind: isApiError(query.error) ? query.error.kind : 'unknown',
      reload,
    };
  }
  return { status: 'ready', section: query.data ?? null, errorKind: null, reload };
}
