import { type PanchangParams, queryKeys } from '@myvedicstar/api-client';
import {
  type FestivalsByDate,
  indexFestivalsByDate,
  panchangLocationParams,
} from '@myvedicstar/domain-models';
import { scopedKey, useLocalDate } from '@myvedicstar/query-cache';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuth } from '../../shared/auth';
import { useTranslation } from '../../shared/i18n';
import { useServices } from '../../shared/services';
import { useLocationState } from '../location/LocationProvider';
import { useTradition } from '../tradition/TraditionProvider';

/** Festivals from the selected location's today for `days` days (`GET /festivals/upcoming`), same as web. */
export function useUpcomingFestivals(days: number) {
  const { api, config } = useServices();
  const { user, isAuthenticated, loading } = useAuth();
  const { location } = useLocationState();
  const { tradition } = useTradition();
  const { locale } = useTranslation();
  const language = locale.split('-')[0];
  const today = useLocalDate(location?.timeZone);

  const params: PanchangParams | null = useMemo(
    () => (location ? { location: panchangLocationParams(location), tradition, language } : null),
    [location, tradition, language],
  );
  const query = useQuery({
    queryKey: scopedKey(
      params
        ? [...queryKeys.festivals.upcoming(params, days), today]
        : ['festivals', 'upcoming', days, 'no-location'],
      user?.id ?? null,
      config.cache,
    ),
    queryFn: ({ signal }) => api.festivals.upcoming({ ...(params as PanchangParams), days }, { signal }),
    enabled: params !== null && isAuthenticated && !loading,
  });
  return { query, location };
}

/** The backend accepts up to 90 days. */
const FESTIVAL_WINDOW_DAYS = 90;

/** Upcoming festivals indexed by date, for the Panchang calendar. */
export function useFestivalsByDate(): FestivalsByDate {
  const { query } = useUpcomingFestivals(FESTIVAL_WINDOW_DAYS);
  return useMemo(() => indexFestivalsByDate(query.data), [query.data]);
}
