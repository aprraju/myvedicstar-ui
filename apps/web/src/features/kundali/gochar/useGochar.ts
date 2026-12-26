import { isApiError, queryKeys } from '@myvedicstar/api-client';
import type { KundaliGochar } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

export interface GocharState {
  status: 'loading' | 'ready' | 'error';
  section: KundaliGochar | null;
  errorKind: string | null;
  reload: () => void;
}

/**
 * Reads the gochar section for one owned profile at `at` (null = the server's now). The instant is part of the key, so
 * the sky for one moment is never shown for another.
 */
export function useGochar(profileId: string, at: string | null): GocharState {
  const { api, config } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: queryKeys.kundali.gochar(userId ?? 'anonymous', profileId, at),
    queryFn: ({ signal }) => api.kundali.gochar(profileId, at ?? undefined, { signal }),
    enabled: userId !== null && config !== undefined,
    placeholderData: (previous) => previous,
  });

  const reload = () => void query.refetch();
  if (hasBlockingError(query)) {
    return {
      status: 'error',
      section: null,
      errorKind: isApiError(query.error) ? query.error.kind : 'unknown',
      reload,
    };
  }
  if (!query.data) return { status: 'loading', section: null, errorKind: null, reload };
  return { status: 'ready', section: query.data, errorKind: null, reload };
}
