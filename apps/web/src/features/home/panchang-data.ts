import type { Glossary } from '@myvedicstar/contracts';
import type { LocalDate } from '@myvedicstar/date-time';
import type { DayOverviewSource } from '@myvedicstar/domain-models';

/** Each file becomes its own download, so a visitor loads one city's month. No API is called. */
const MONTHS = import.meta.glob<{ days: DayOverviewSource[] }>('./panchang-data/*.*.json', {
  import: 'default',
});
const loadGlossary = () => import('./panchang-data/glossary.json');

export interface HomeDay {
  day: DayOverviewSource;
  glossary: Glossary;
}

/** One city's Panchang on a date, or undefined when the files do not reach that date. */
export async function loadHomeDay(cityId: string, date: LocalDate): Promise<HomeDay | undefined> {
  const load = MONTHS[`./panchang-data/${cityId}.${date.slice(0, 7)}.json`];
  if (!load) return undefined;
  const [month, glossary] = await Promise.all([load(), loadGlossary()]);
  const day = month.days.find((candidate) => candidate.date === date);
  return day && { day, glossary: glossary.default as unknown as Glossary };
}
