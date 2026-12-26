import { queryKeys } from '@myvedicstar/api-client';
import type { DashaSystem, KundaliDashaPeriods } from '@myvedicstar/contracts';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../../shared/auth/useAuth';
import { hasBlockingError } from '../../../shared/errors/query-error';
import { useServices } from '../../../shared/services/ServicesContext';

export interface DashaPeriodsState {
  status: 'loading' | 'ready' | 'error';
  data: KundaliDashaPeriods | null;
  reload: () => void;
}

/**
 * The sub-periods of one dasha period, fetched only when that period is opened. The key carries the system and the
 * index path, so the children of one period can never be served for another. Periods are fixed by the birth data, so
 * an opened level stays cached for the session.
 */
export function useDashaPeriods(
  profileId: string,
  system: DashaSystem,
  path: readonly number[],
): DashaPeriodsState {
  const { api } = useServices();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const query = useQuery({
    queryKey: queryKeys.kundali.dashaPeriods(userId ?? 'anonymous', profileId, system, path.join('.')),
    queryFn: ({ signal }) => api.kundali.dashaPeriods(profileId, { system, path }, { signal }),
    enabled: userId !== null,
    staleTime: Infinity,
  });

  const reload = () => void query.refetch();
  if (hasBlockingError(query)) return { status: 'error', data: null, reload };
  if (query.isPending || !query.data) return { status: 'loading', data: null, reload };
  return { status: 'ready', data: query.data, reload };
}
