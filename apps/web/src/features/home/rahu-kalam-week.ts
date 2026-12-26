import { HOME_CITIES } from './cities';

/** One city for each time zone of the mainland United States, from east to west. */
export const US_CITIES = HOME_CITIES.filter((city) => 'zone' in city);

interface Day {
  readonly date: string;
  readonly inauspiciousPeriods?: readonly { kind: string; start: string; end: string }[];
}

/**
 * Rahu Kalam of each day, one per city, for the dates that every city has. Used by the page and by the deployment's
 * pre-renderer, so both show the same table.
 */
export function rahuKalamRows(byCity: readonly (readonly Day[])[], dates: readonly string[]) {
  return dates.flatMap((date) => {
    const periods = byCity.flatMap(
      (days) =>
        days
          .find((day) => day.date === date)
          ?.inauspiciousPeriods?.find(({ kind }) => kind === 'RahuKalam') ?? [],
    );
    return periods.length === byCity.length ? [{ date, periods }] : [];
  });
}
