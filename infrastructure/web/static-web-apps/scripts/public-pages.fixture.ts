/** A small, made-up data file in the exporter's format: two cities, three days, and a year of monthly observances. */
import type { PublicPagesData } from './public-pages.ts';

const FIRST_DAY = Date.UTC(2027, 0, 1);
const dateAt = (day: number) => new Date(FIRST_DAY + day * 86_400_000).toISOString().slice(0, 10);

const day = (date: string, offset: string) => ({
  date,
  weekday: 'Friday',
  sunrise: `${date}T07:05:59${offset}`,
  sunset: `${date}T17:40:00${offset}`,
  nextSunrise: `${date}T07:06:00${offset}`,
  tithis: [
    { name: 'Krishna <Ashtami>', start: `${date}T01:00:00${offset}`, end: `${date}T12:04:00${offset}` },
  ],
  nakshatras: [{ name: 'Hasta', start: `${date}T01:00:00${offset}`, end: '2027-01-09T00:15:00-06:00' }],
  yogas: [],
  karanas: [],
  periods: [
    {
      name: 'Rahu Kalam',
      start: `${date}T10:30:00${offset}`,
      end: `${date}T12:00:00${offset}`,
      kind: 'RahuKalam',
      classification: 'Avoid',
    },
  ],
  festivals: [],
});

/** One date for every step of the year, so no monthly observance has a gap. */
const every = (key: string, step: number) =>
  Array.from({ length: Math.floor(364 / step) }, (_, index) => ({
    key,
    date: dateAt((index + 1) * step - 1),
  }));

const city = (
  slug: string,
  name: string,
  country: string,
  timeZone: string,
  offset: string,
  diwali: string,
) => ({
  slug,
  name,
  region: null,
  country,
  timeZone,
  days: ['2027-01-01', '2027-01-02', '2027-01-03'].map((date) => day(date, offset)),
  festivals: [
    ...every('Ekadashi', 15),
    ...every('Purnima', 29),
    ...every('Amavasya', 29),
    { key: 'Diwali', date: diwali, start: `${diwali}T08:00:00${offset}`, end: `${diwali}T20:00:00${offset}` },
  ],
});

const terms = [
  'tithi nakshatra yoga karana vara RahuKalam Yamagandam GulikaKalam Varjyam DurMuhurtam AbhijitMuhurta',
  'BrahmaMuhurta AmritKalam',
]
  .join(' ')
  .split(' ');

export const publicPagesFixture: PublicPagesData = {
  formatVersion: 1,
  generatedAt: '2027-01-01T06:00:00.000Z',
  festivalYear: 2027,
  glossary: Object.fromEntries(terms.map((term) => [term, { name: term, meaning: `What ${term} means.` }])),
  festivals: {
    Ekadashi: { name: 'Ekadashi', description: 'Fast.', category: 'observance' },
    Purnima: { name: 'Purnima', description: 'Full moon.', category: 'observance' },
    Amavasya: { name: 'Amavasya', description: 'New moon.', category: 'observance' },
    Diwali: { name: 'Diwali', description: 'The festival of lights.', category: 'festival' },
  },
  cities: [
    city('austin', 'Austin', 'United States', 'America/Chicago', '-06:00', '2027-10-28'),
    city('chennai', 'Chennai', 'India', 'Asia/Kolkata', '+05:30', '2027-10-29'),
  ],
};
