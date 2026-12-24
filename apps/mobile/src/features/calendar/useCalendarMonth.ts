import { type PanchangParams } from '@myvedicstar/api-client';
import { buildCalendarMonth, panchangLocationParams, type YearMonth } from '@myvedicstar/domain-models';
import { panchangMonthOptions } from '@myvedicstar/query-cache';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuth } from '../../shared/auth';
import { useTranslation } from '../../shared/i18n';
import { useServices } from '../../shared/services';
import { useLocationState } from '../location/LocationProvider';
import { useTradition } from '../tradition/TraditionProvider';

/** One month of Panchang for the selected location, tradition and language, laid out as a calendar; same as web. */
export function useCalendarMonth({ year, month }: YearMonth, now: number) {
  const { api, config } = useServices();
  const { user, isAuthenticated, loading } = useAuth();
  const client = useQueryClient();
  const { location } = useLocationState();
  const { tradition } = useTradition();
  const { locale } = useTranslation();
  const language = locale.split('-')[0];

  const params: PanchangParams | null = useMemo(
    () => (location ? { location: panchangLocationParams(location), tradition, language } : null),
    [location, tradition, language],
  );
  const query = useQuery(
    panchangMonthOptions(
      { api, params, userId: user?.id ?? null, enabled: isAuthenticated && !loading, settings: config.cache },
      client,
      year,
      month,
    ),
  );
  const calendar = useMemo(
    () => buildCalendarMonth(query.data, { year, month }, now),
    [query.data, year, month, now],
  );
  return { query, location, calendar };
}
