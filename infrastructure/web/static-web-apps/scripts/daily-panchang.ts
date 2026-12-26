/**
 * Daily Panchang files for posts on social media, one per country and date:
 *
 *   /data/panchang/index.json             the countries, their cities and the dates there are
 *   /data/panchang/us/2026-12-26.json     the United States: New York, Dallas, Denver, Los Angeles
 *   /data/panchang/in/2026-12-26.json     India: Hyderabad, Bengaluru, Chennai, Mumbai
 *
 * They are written during each deployment from the data behind the home page's tiles, so no API is called or opened, and
 * reading them needs no token. The format is described in README.md, "Daily Panchang files".
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { HOME_CITIES } from '../../../../apps/web/src/features/home/cities.ts';

const SOURCE = fileURLToPath(
  new URL('../../../../apps/web/src/features/home/panchang-data/', import.meta.url),
);
const DAILY_PANCHANG_PATH = '/data/panchang';

export interface Span {
  readonly name: string;
  readonly start: string;
  readonly end: string;
}
export interface Period extends Span {
  readonly kind: string;
  readonly classification: string;
  readonly overlaps?: readonly Period[];
}
interface Day {
  readonly date: string;
  readonly weekdayName: string;
  readonly sunrise: string;
  readonly sunset: string;
  readonly nextSunrise: string;
  readonly tithis: readonly (Span & { number: number })[];
  readonly nakshatras: readonly Span[];
  readonly yogas: readonly Span[];
  readonly karanas: readonly Span[];
  readonly auspiciousPeriods: readonly Period[];
  readonly inauspiciousPeriods: readonly Period[];
}

/** The first city is the one to use when a post shows a single city. */
export const COUNTRIES = [
  { code: 'us', name: 'United States', zone: /^America\// },
  { code: 'in', name: 'India', zone: /^Asia\/Kolkata$/ },
].map(({ zone, ...country }) => ({
  ...country,
  cities: HOME_CITIES.filter((city) => zone.test(city.timeZone)),
}));

/** `CST`, `EDT`, `IST`: the clock in use in that zone at an instant. */
export function zoneLabel(timeZone: string, instant: string): string {
  if (timeZone === 'Asia/Kolkata') return 'IST';
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(
    new Date(instant),
  );
  return parts.find(({ type }) => type === 'timeZoneName')?.value ?? timeZone;
}

const span = ({ name, start, end }: Span) => ({ name, start, end });
const byStart = (a: Span, b: Span) => Date.parse(a.start) - Date.parse(b.start);
const period = (item: Period) => ({
  kind: item.kind,
  ...span(item),
  // The part of a good time that a time to avoid covers.
  ...(item.overlaps ? { overlaps: item.overlaps.map(({ kind, ...rest }) => ({ kind, ...span(rest) })) } : {}),
});

export function daysOf(cityId: string): Day[] {
  return readdirSync(SOURCE)
    .filter((file) => file.startsWith(`${cityId}.`))
    .sort()
    .flatMap((file) => (JSON.parse(readFileSync(join(SOURCE, file), 'utf8')) as { days: Day[] }).days);
}

/** Writes every file under `out` and returns how many dates each country has. */
export function writeDailyPanchang(out: string): number {
  const root = join(out, DAILY_PANCHANG_PATH);
  let dates: string[] | undefined;
  for (const { code, name, cities } of COUNTRIES) {
    const byCity = cities.map((city) => ({
      city,
      days: new Map(daysOf(city.id).map((day) => [day.date, day])),
    }));
    // Only dates that every city has, so a file is never missing one.
    const own = [...(byCity[0]?.days.keys() ?? [])].filter((date) =>
      byCity.every(({ days }) => days.has(date)),
    );
    if (own.length === 0) throw new Error(`No Panchang data for ${name}`);
    // The index promises one range of dates for every country.
    if (dates && String(dates) !== String(own)) throw new Error(`${name} has other dates than the rest`);
    dates = own;
    mkdirSync(join(root, code), { recursive: true });
    for (const date of own) {
      const content = {
        formatVersion: 1,
        country: code,
        countryName: name,
        date,
        cities: byCity.map(({ city, days }) => {
          const day = days.get(date) as Day;
          return {
            id: city.id,
            name: city.name,
            timeZone: city.timeZone,
            timeZoneLabel: zoneLabel(city.timeZone, day.sunrise),
            weekday: day.weekdayName,
            // At sunrise, like the first tithi below.
            paksha: (day.tithis[0]?.number ?? 1) <= 15 ? 'Shukla Paksha' : 'Krishna Paksha',
            sunrise: day.sunrise,
            sunset: day.sunset,
            nextSunrise: day.nextSunrise,
            tithi: day.tithis.map(span),
            nakshatra: day.nakshatras.map(span),
            yoga: day.yogas.map(span),
            karana: day.karanas.map(span),
            auspicious: [...day.auspiciousPeriods].sort(byStart).map(period),
            avoid: [...day.inauspiciousPeriods].sort(byStart).map(period),
          };
        }),
      };
      writeFileSync(join(root, code, `${date}.json`), `${JSON.stringify(content)}\n`);
    }
  }
  const index = {
    formatVersion: 1,
    firstDate: dates?.[0],
    lastDate: dates?.at(-1),
    countries: COUNTRIES.map(({ code, name, cities }) => ({
      code,
      name,
      cities: cities.map(({ id, name: city, timeZone }) => ({ id, name: city, timeZone })),
      path: `${DAILY_PANCHANG_PATH}/${code}/{yyyy-MM-dd}.json`,
    })),
  };
  writeFileSync(join(root, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  return dates?.length ?? 0;
}
