import type { Festival, FestivalsResponse } from '@myvedicstar/contracts';
import type { LocalDate } from '@myvedicstar/date-time';

export interface FestivalMonth {
  /** `yyyy-MM`. */
  key: string;
  title: string;
  items: Festival[];
}

/** Consecutive festivals of the same calendar month, in the backend's (date) order. */
export function groupFestivalsByMonth(festivals: readonly Festival[], locale: string): FestivalMonth[] {
  const format = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const groups: FestivalMonth[] = [];
  for (const festival of festivals) {
    const key = festival.date.slice(0, 7);
    let group = groups.at(-1);
    if (group?.key !== key) {
      const [year, month] = key.split('-').map(Number) as [number, number];
      group = { key, title: format.format(Date.UTC(year, month - 1, 1)), items: [] };
      groups.push(group);
    }
    group.items.push(festival);
  }
  return groups;
}

export interface FestivalsByDate {
  /** Festivals per local date, in the backend's order. */
  byDate: ReadonlyMap<LocalDate, readonly Festival[]>;
  /** Dates the data covers (`from`–`to`); outside it nothing is known (not "no festival"). */
  covers: (date: LocalDate) => boolean;
  festivalsOn: (date: LocalDate) => readonly Festival[];
}

const EMPTY: readonly Festival[] = [];

/** Indexes an upcoming-festivals response by local date; without a response nothing is covered. */
export function indexFestivalsByDate(data: FestivalsResponse | undefined): FestivalsByDate {
  const byDate = new Map<LocalDate, Festival[]>();
  for (const festival of data?.festivals ?? []) {
    const list = byDate.get(festival.date);
    if (list) list.push(festival);
    else byDate.set(festival.date, [festival]);
  }
  return {
    byDate,
    covers: (date) => data !== undefined && date >= data.from && date <= data.to,
    festivalsOn: (date) => byDate.get(date) ?? EMPTY,
  };
}
