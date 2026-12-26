import type { Glossary } from '@myvedicstar/contracts';
import { addDays, type LocalDate } from '@myvedicstar/date-time';
import type { DayOverviewSource } from '@myvedicstar/domain-models';

/** Addresses of the data files, which ship with this website. They are data, not code, so no script holds them. */
const FILES = import.meta.glob<string>('./panchang-data/*.json', {
  query: '?url',
  import: 'default',
  eager: true,
});

export interface HomeDay {
  day: DayOverviewSource;
  /** The day before; its Tithi, Nakshatra, Yoga and Karana are in force until sunrise. */
  previous: DayOverviewSource | undefined;
  glossary: Glossary;
}

const urlOf = (name: string) => FILES[`./panchang-data/${name}.json`];
const monthOf = (cityId: string, date: LocalDate) => urlOf(`${cityId}.${date.slice(0, 7)}`);

/** Whether the files reach a date. */
export const hasHomeDay = (cityId: string, date: LocalDate): boolean => monthOf(cityId, date) !== undefined;

/** Reads one file. It comes from this website's own address; no API is called. */
async function read<T>(url: string | undefined): Promise<T | undefined> {
  if (!url) return undefined;
  const response = await window.fetch(new URL(url, window.location.href));
  if (!response.ok) throw new Error(`HTTP ${response.status} loading the home page's Panchang`);
  return (await response.json()) as T;
}

/** One city's days in the months of `dates`; a month that the files do not reach is left out. */
export async function loadHomeDays(
  cityId: string,
  dates: readonly LocalDate[],
): Promise<DayOverviewSource[]> {
  const urls = new Set(dates.map((date) => monthOf(cityId, date)));
  const months = await Promise.all([...urls].map((url) => read<{ days: DayOverviewSource[] }>(url)));
  return months.flatMap((month) => month?.days ?? []);
}

/** One city's Panchang on a date. */
export async function loadHomeDay(cityId: string, date: LocalDate): Promise<HomeDay> {
  const before = addDays(date, -1);
  const [glossary, days] = await Promise.all([
    read<Glossary>(urlOf('glossary')),
    loadHomeDays(cityId, [before, date]),
  ]);
  const day = days.find((candidate) => candidate.date === date);
  if (!day || !glossary) throw new Error(`No Panchang for ${cityId} on ${date}`);
  return { day, previous: days.find((candidate) => candidate.date === before), glossary };
}
