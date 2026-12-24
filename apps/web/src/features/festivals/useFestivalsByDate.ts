import { type FestivalsByDate, indexFestivalsByDate } from '@myvedicstar/domain-models';
import { useMemo } from 'react';

import { useUpcomingFestivals } from './useUpcomingFestivals';

export type { FestivalsByDate } from '@myvedicstar/domain-models';

/** The backend accepts up to 90 days; one cached request serves the day card, calendar tiles and day panel. */
const FESTIVAL_WINDOW_DAYS = 90;

/** Upcoming festivals (today + 90 days) for the selected location and tradition, indexed by date. */
export function useFestivalsByDate(): FestivalsByDate {
  const { query } = useUpcomingFestivals(FESTIVAL_WINDOW_DAYS);
  return useMemo(() => indexFestivalsByDate(query.data), [query.data]);
}
