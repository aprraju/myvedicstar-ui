import { type ApiClient, queryKeys } from '@myvedicstar/api-client';
import type { ChartStyle, DashaSystem, KarakaScheme } from '@myvedicstar/contracts';
import { useAccountSettings } from '@myvedicstar/query-cache';
import { keepPreviousData, useQuery, type UseQueryOptions } from '@tanstack/react-query';

import { useAuth } from '../../shared/auth';
import { useServices } from '../../shared/services';

const keys = queryKeys.kundali;

/** A signed-in Kundali read under the same cache keys as web. */
function useRead<T>(
  key: (userId: string) => readonly unknown[],
  read: (api: ApiClient, signal: AbortSignal) => Promise<T>,
  options: Partial<Pick<UseQueryOptions<T>, 'enabled' | 'staleTime' | 'placeholderData'>> = {},
) {
  const { api } = useServices();
  const { user } = useAuth();
  return useQuery<T>({
    ...options,
    queryKey: key(user?.id ?? 'anonymous'),
    queryFn: ({ signal }) => read(api, signal),
    enabled: user !== null && user !== undefined && (options.enabled ?? true),
  });
}

export const usePlanets = (id: string) =>
  useRead(
    (user) => keys.planets(user, id),
    (api, signal) => api.kundali.planets(id, { signal }),
  );
export const useChart = (id: string, divisions: number) =>
  useRead(
    (user) => keys.chart(user, id, divisions),
    (api, signal) => api.kundali.chart(id, divisions, { signal }),
  );
export const useVargas = (id: string) =>
  useRead(
    (user) => keys.vargas(user, id),
    (api, signal) => api.kundali.vargas(id, { signal }),
  );
export const useBhavas = (id: string) =>
  useRead(
    (user) => keys.bhavas(user, id),
    (api, signal) => api.kundali.bhavas(id, { signal }),
  );
export const useCapabilities = () =>
  useRead(
    () => keys.capabilities(),
    (api, signal) => api.kundali.capabilities({ signal }),
  );
export const useDashas = (id: string, system: DashaSystem | null) =>
  useRead(
    (user) => keys.dashas(user, id, system ?? 'pending', null),
    (api, signal) => api.kundali.dashas(id, { system: system as DashaSystem }, { signal }),
    { enabled: system !== null },
  );
export const useDashaPeriods = (id: string, system: DashaSystem, path: readonly number[]) =>
  useRead(
    (user) => keys.dashaPeriods(user, id, system, path.join('.')),
    (api, signal) => api.kundali.dashaPeriods(id, { system, path }, { signal }),
    { staleTime: Infinity },
  );
export const useBala = (id: string) =>
  useRead(
    (user) => keys.bala(user, id),
    (api, signal) => api.kundali.bala(id, { signal }),
  );
export const useAshtakavarga = (id: string) =>
  useRead(
    (user) => keys.ashtakavarga(user, id),
    (api, signal) => api.kundali.ashtakavarga(id, { signal }),
  );
export const useGochar = (id: string, at: string | null) =>
  useRead(
    (user) => keys.gochar(user, id, at),
    (api, signal) => api.kundali.gochar(id, at ?? undefined, { signal }),
    { placeholderData: keepPreviousData as never },
  );
export const useTransits = (id: string) =>
  useRead(
    (user) => keys.transits(user, id),
    (api, signal) => api.kundali.transits(id, { signal }),
  );
export const useVarshaphal = (id: string) =>
  useRead(
    (user) => keys.varshaphal(user, id),
    (api, signal) => api.kundali.varshaphal(id, { signal }),
  );
export const useYogas = (id: string) =>
  useRead(
    (user) => keys.yogas(user, id),
    (api, signal) => api.kundali.yogas(id, { signal }),
  );
export const useKp = (id: string) =>
  useRead(
    (user) => keys.kp(user, id),
    (api, signal) => api.kundali.kp(id, { signal }),
  );
export const useRulingPlanets = (
  place: { latitude: number; longitude: number; timeZone: string } | null,
  at: string,
) =>
  useRead(
    () => keys.kpRulingPlanets(place?.latitude ?? 0, place?.longitude ?? 0, place?.timeZone ?? 'none', at),
    (api, signal) =>
      api.kundali.kpRulingPlanets(
        {
          latitude: place?.latitude ?? 0,
          longitude: place?.longitude ?? 0,
          timezoneId: place?.timeZone ?? 'UTC',
          at,
        },
        { signal },
      ),
    { enabled: place !== null, staleTime: Infinity },
  );
export const useJaimini = (id: string, scheme: KarakaScheme) =>
  useRead(
    (user) => keys.jaimini(user, id, scheme),
    (api, signal) => api.kundali.jaimini(id, scheme, { signal }),
  );
export const useUpagrahas = (id: string) =>
  useRead(
    (user) => keys.upagrahas(user, id),
    (api, signal) => api.kundali.upagrahas(id, { signal }),
  );
export const useKarakas = (id: string, scheme: KarakaScheme) =>
  useRead(
    (user) => keys.details(user, id, 'karakas', scheme),
    (api, signal) => api.kundali.karakas(id, scheme, { signal }),
  );
export const useBasicDetails = (id: string) =>
  useRead(
    (user) => keys.details(user, id, 'basic'),
    (api, signal) => api.kundali.basicDetails(id, { signal }),
  );
export const useAvakhada = (id: string) =>
  useRead(
    (user) => keys.details(user, id, 'avakhada'),
    (api, signal) => api.kundali.avakhada(id, { signal }),
  );
export const useFriendship = (id: string) =>
  useRead(
    (user) => keys.details(user, id, 'friendship'),
    (api, signal) => api.kundali.friendship(id, { signal }),
  );
export const useAvasthas = (id: string) =>
  useRead(
    (user) => keys.details(user, id, 'avasthas'),
    (api, signal) => api.kundali.avasthas(id, { signal }),
  );

/** The chart style saved in Settings; South Indian until it is known, as on web. */
export function useChartStyle(): ChartStyle {
  const { api } = useServices();
  const { user } = useAuth();
  return useAccountSettings(api, user?.id).query.data?.chartStyle ?? 'south-indian';
}

/** The dasha system saved in Settings; null while Settings load. */
export function useDashaSystem(): DashaSystem | null {
  const { api } = useServices();
  const { user } = useAuth();
  const { query } = useAccountSettings(api, user?.id);
  return query.isError ? 'vimshottari' : (query.data?.dashaSystem ?? null);
}
