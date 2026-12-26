import { isApiError, queryKeys } from '@myvedicstar/api-client';
import type { KundaliVargas } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

export interface VargasState {
  status: 'loading' | 'ready' | 'error';
  /** The payload exactly as the API returned it; nothing here computes or repairs a value. */
  section: KundaliVargas | null;
  errorKind: string | null;
  reload: () => void;
}

/** Reads the vargas section for one owned Astro Profile. Keyed by user and profile, like every Kundali section. */
export function useVargas(profileId: string | null): VargasState {
  const { api, config } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: queryKeys.kundali.vargas(userId ?? 'anonymous', profileId ?? 'none'),
    queryFn: ({ signal }) => api.kundali.vargas(profileId as string, { signal }),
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
