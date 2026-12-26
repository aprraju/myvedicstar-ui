import { isApiError, queryKeys } from '@myvedicstar/api-client';
import type { KundaliKp, KundaliKpRulingPlanets } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

type Status = 'loading' | 'ready' | 'error';

export interface KpState {
  status: Status;
  section: KundaliKp | null;
  errorKind: string | null;
  reload: () => void;
}

/** Reads the natal KP chart for one owned Astro Profile. The payload is shown as returned; nothing is recomputed. */
export function useKp(profileId: string | null): KpState {
  const { api, config } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: queryKeys.kundali.kp(userId ?? 'anonymous', profileId ?? 'none'),
    queryFn: ({ signal }) => api.kundali.kp(profileId as string, { signal }),
    enabled: profileId !== null && userId !== null && config !== undefined,
  });

  const reload = () => void query.refetch();
  if (profileId === null || userId === null || query.isPending) {
    return { status: 'loading', section: null, errorKind: null, reload };
  }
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

export interface RulingPlace {
  latitude: number;
  longitude: number;
  timeZone: string;
}

/**
 * KP ruling planets for a place at an instant. The instant is part of the key and only changes when the reader asks
 * for an update, so the panel never re-fetches on its own and the shown time always matches the shown lords.
 */
export function useKpRulingPlanets(place: RulingPlace | null, at: string) {
  const { api, config } = useServices();
  const { user } = useAuth();
  const enabled = place !== null && user !== null && config !== undefined;

  return useQuery<KundaliKpRulingPlanets>({
    queryKey: queryKeys.kundali.kpRulingPlanets(
      place?.latitude ?? 0,
      place?.longitude ?? 0,
      place?.timeZone ?? 'none',
      at,
    ),
    queryFn: ({ signal }) =>
      api.kundali.kpRulingPlanets(
        {
          latitude: place?.latitude ?? 0,
          longitude: place?.longitude ?? 0,
          timezoneId: place?.timeZone ?? 'UTC',
          at,
        },
        { signal },
      ),
    enabled,
    staleTime: Infinity,
  });
}
