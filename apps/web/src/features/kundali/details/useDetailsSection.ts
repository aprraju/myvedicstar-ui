import { isApiError, queryKeys } from '@myvedicstar/api-client';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

type ApiClient = ReturnType<typeof useServices>['api'];

export interface DetailsState<T> {
  status: 'loading' | 'ready' | 'error';
  data: T | null;
  /** ApiError kind, so the host can tell 404 from a transient failure without parsing text. */
  errorKind: string | null;
  reload: () => void;
}

/**
 * Reads one chart-details section (basic details, Avakhada, friendship, karakas, avasthas) for an owned profile.
 *
 * Same contract as the other Kundali hooks: the server is the only source of values, the cache key carries the user,
 * the profile and any variant (the karaka scheme), and each section loads on its own so one failing never blanks
 * another.
 */
export function useDetailsSection<T>(
  section: string,
  profileId: string | null,
  fetcher: (api: ApiClient, profileId: string, signal: AbortSignal) => Promise<T>,
  variant: string | null = null,
): DetailsState<T> {
  const { api, config } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: queryKeys.kundali.details(userId ?? 'anonymous', profileId ?? 'none', section, variant),
    queryFn: ({ signal }) => fetcher(api, profileId as string, signal),
    enabled: profileId !== null && userId !== null && config !== undefined,
  });

  const reload = () => void query.refetch();
  if (profileId === null || userId === null || query.isPending) {
    return { status: 'loading', data: null, errorKind: null, reload };
  }
  if (hasBlockingError(query)) {
    return {
      status: 'error',
      data: null,
      errorKind: isApiError(query.error) ? query.error.kind : 'unknown',
      reload,
    };
  }
  return { status: 'ready', data: query.data ?? null, errorKind: null, reload };
}
