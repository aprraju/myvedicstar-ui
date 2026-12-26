import { isApiError, queryKeys } from '@myvedicstar/api-client';
import type { KarakaScheme, KundaliJaimini, KundaliUpagrahas } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

export interface SectionQueryState<T> {
  status: 'loading' | 'ready' | 'error';
  section: T | null;
  errorKind: string | null;
  reload: () => void;
}

function toState<T>(
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    data: T | undefined;
    refetch: () => unknown;
  },
  ready: boolean,
): SectionQueryState<T> {
  const reload = () => void query.refetch();
  if (!ready || query.isPending) return { status: 'loading', section: null, errorKind: null, reload };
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

/** Jaimini points for one owned Astro Profile under the reader's karaka scheme, shown as returned. */
export function useJaimini(
  profileId: string | null,
  scheme: KarakaScheme,
): SectionQueryState<KundaliJaimini> {
  const { api, config } = useServices();
  const userId = useAuth().user?.id ?? null;
  const ready = profileId !== null && userId !== null && config !== undefined;
  const query = useQuery({
    queryKey: queryKeys.kundali.jaimini(userId ?? 'anonymous', profileId ?? 'none', scheme),
    queryFn: ({ signal }) => api.kundali.jaimini(profileId as string, scheme, { signal }),
    enabled: ready,
  });
  return toState(query, ready);
}

/** Upagrahas for one owned Astro Profile, shown as returned. Loads independently of the Jaimini section. */
export function useUpagrahas(profileId: string | null): SectionQueryState<KundaliUpagrahas> {
  const { api, config } = useServices();
  const userId = useAuth().user?.id ?? null;
  const ready = profileId !== null && userId !== null && config !== undefined;
  const query = useQuery({
    queryKey: queryKeys.kundali.upagrahas(userId ?? 'anonymous', profileId ?? 'none'),
    queryFn: ({ signal }) => api.kundali.upagrahas(profileId as string, { signal }),
    enabled: ready,
  });
  return toState(query, ready);
}
