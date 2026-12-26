/**
 * Renders the public Panchang, festival and guide pages as finished HTML.
 *
 *   /panchang/                     every city
 *   /panchang/<city>/              today in one city
 *   /panchang/<city>/<date>/       one date in one city
 *   /hindu-festivals/<year>/             the festivals of a year (/festivals is an app page behind sign-in)
 *   /hindu-festivals/<year>/<festival>/  one festival (or all Ekadashi, Purnima or Amavasya dates) in every city
 *   /guide/<term>/                 what a term means, with today's times in every city
 *
 * The values come from one data file that the MyVedicDay repository writes (`npm run export:public`). The pages load no
 * JavaScript and call no API, so every API endpoint keeps its sign-in.
 *
 * Off unless a deployment names the data file (PUBLIC_PAGES_DATA, see render.ts). The scheduled run of the Web workflow
 * renders them again after midnight in each region.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const SITE_NAME = 'My Vedic Star';

/** The data covers a year; each city gets the dates around its own today. */
const PAST_DAYS = 30;
const COMING_DAYS = 60;
/** Fewer days left than this, and every deployment warns that the data must be exported again. */
const RENEW_BEFORE_DAYS = 60;
const DAY_MS = 86_400_000;

interface Span {
  readonly name: string;
  readonly start: string;
  readonly end: string;
}

interface Period extends Span {
  readonly kind: string;
  readonly classification: string;
}

interface Day {
  readonly date: string;
  readonly weekday: string;
  readonly sunrise: string;
  readonly sunset: string;
  readonly nextSunrise: string;
  readonly tithis: readonly Span[];
  readonly nakshatras: readonly Span[];
  readonly yogas: readonly Span[];
  readonly karanas: readonly Span[];
  readonly periods: readonly Period[];
  readonly festivals: readonly string[];
}

interface FestivalDate {
  readonly key: string;
  readonly date: string;
  readonly start?: string;
  readonly end?: string;
}

interface City {
  readonly slug: string;
  readonly name: string;
  readonly region: string | null;
  readonly country: string;
  readonly timeZone: string;
  readonly days: readonly Day[];
  readonly festivals: readonly FestivalDate[];
}

export interface PublicPagesData {
  readonly formatVersion: number;
  readonly generatedAt: string;
  readonly festivalYear: number;
  readonly glossary: Readonly<Record<string, { readonly name: string; readonly meaning: string }>>;
  readonly festivals: Readonly<
    Record<string, { readonly name: string; readonly description: string; readonly category: string }>
  >;
  readonly cities: readonly City[];
}

export interface PublicPage {
  /** Site path with a trailing slash, which is how the static host serves `<path>/index.html`. */
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly html: string;
}

class PublicPagesError extends Error {}

/** A value the data must hold; publishing stops when it does not. */
function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new PublicPagesError(`The data has no ${what}`);
  return value;
}

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return groups;
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slugOf = (value: string): string =>
  value
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Dates are plain calendar dates; formatting them in UTC keeps the day whatever the build machine's zone is. */
const dateFormat = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options });
const LONG = dateFormat({ month: 'long', day: 'numeric', year: 'numeric' });
const FULL = dateFormat({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const SHORT = dateFormat({ month: 'short', day: 'numeric' });
const WEEKDAY = dateFormat({ weekday: 'short', month: 'short', day: 'numeric' });
const MONTH = dateFormat({ month: 'long', year: 'numeric' });
const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const longDate = (date: string) => LONG.format(utc(date));
const fullDate = (date: string) => FULL.format(utc(date));
const shortDate = (date: string) => SHORT.format(utc(date));

/** The wall-clock time an instant carries, cut to the minute as the app shows it; the date is added when it differs. */
function clock(instant: string, date: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(instant);
  if (!match) throw new PublicPagesError(`Not a local time: ${instant}`);
  const hour = Number(match[2]);
  const time = `${hour % 12 || 12}:${match[3]} ${hour < 12 ? 'AM' : 'PM'}`;
  return match[1] === date ? time : `${time} (${shortDate(match[1] ?? date)})`;
}

const zoneName = (timeZone: string, date: string): string =>
  new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'long' })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((part) => part.type === 'timeZoneName')?.value ?? timeZone;

const localDate = (now: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    now,
  );

const placeOf = (city: City): string => [city.name, city.region ?? city.country].join(', ');
const link = (path: string, text: string): string => `<a href="${escapeHtml(path)}">${escapeHtml(text)}</a>`;
const list = (items: readonly string[]): string =>
  `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
/** Cells are HTML; the first cell of each row is its header. Wide tables scroll inside their own box. */
const table = (caption: string, head: readonly string[], rows: readonly (readonly string[])[]): string =>
  `<div class="public-table" tabindex="0" role="region" aria-label="${escapeHtml(caption)}"><table><caption>${escapeHtml(caption)}</caption><thead><tr>${head
    .map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map(
      ([first, ...rest]) =>
        `<tr><th scope="row">${first}</th>${rest.map((cell) => `<td>${cell}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div>`;

/** Terms with a guide page. `period` reads that kind from each day; `limb` reads one of the five limbs. */
const GUIDES: readonly { key: string; slug: string; period?: string; limb?: Limb }[] = [
  { key: 'RahuKalam', slug: 'rahu-kalam', period: 'RahuKalam' },
  { key: 'Yamagandam', slug: 'yamagandam', period: 'Yamagandam' },
  { key: 'GulikaKalam', slug: 'gulika-kalam', period: 'GulikaKalam' },
  { key: 'Varjyam', slug: 'varjyam', period: 'Varjyam' },
  { key: 'DurMuhurtam', slug: 'dur-muhurtam', period: 'DurMuhurtam' },
  { key: 'AbhijitMuhurta', slug: 'abhijit-muhurta', period: 'AbhijitMuhurta' },
  { key: 'BrahmaMuhurta', slug: 'brahma-muhurta', period: 'BrahmaMuhurta' },
  { key: 'AmritKalam', slug: 'amrit-kalam', period: 'AmritKalam' },
  { key: 'tithi', slug: 'tithi', limb: 'tithis' },
  { key: 'nakshatra', slug: 'nakshatra', limb: 'nakshatras' },
  { key: 'yoga', slug: 'yoga', limb: 'yogas' },
  { key: 'karana', slug: 'karana', limb: 'karanas' },
  { key: 'vara', slug: 'vara' },
];
type Limb = 'tithis' | 'nakshatras' | 'yogas' | 'karanas';
const LIMBS: readonly { limb: Limb; key: string }[] = [
  { limb: 'tithis', key: 'tithi' },
  { limb: 'nakshatras', key: 'nakshatra' },
  { limb: 'yogas', key: 'yoga' },
  { limb: 'karanas', key: 'karana' },
];

/**
 * Observances that return every month. A named festival replaces the plain entry on its day (Guru Purnima replaces
 * Purnima), so the named ones are listed too, with their name: some follow the evening or the night of the lunar day and
 * can fall a day before the sunrise date. `gap` is the longest time between two dates; a longer one means one is missing.
 */
const MONTHLY: readonly {
  slug: string;
  name: string;
  keys: readonly string[];
  gap: number;
  about: string;
}[] = [
  {
    slug: 'ekadashi',
    name: 'Ekadashi',
    keys: ['Ekadashi', 'DevshayaniEkadashi', 'PrabodhiniEkadashi', 'GitaJayanti'],
    gap: 17,
    about:
      'Ekadashi is the eleventh lunar day of each fortnight, observed with fasting in honor of Lord Vishnu.',
  },
  {
    slug: 'purnima',
    name: 'Purnima',
    keys: [
      'Purnima',
      'HolikaDahan',
      'HanumanJayanti',
      'BuddhaPurnima',
      'GuruPurnima',
      'RakshaBandhan',
      'SharadPurnima',
      'KartikaPurnima',
    ],
    gap: 31,
    about: 'Purnima is the full moon day, the last lunar day of the waxing fortnight.',
  },
  {
    slug: 'amavasya',
    name: 'Amavasya',
    keys: ['Amavasya', 'MahalayaAmavasya', 'Diwali'],
    gap: 31,
    about: 'Amavasya is the new moon day, the last lunar day of the waning fortnight.',
  },
];

export interface PublicPagesOptions {
  readonly siteUrl: string;
  readonly stylesheetHref: string;
  /** The moment of the build: decides which date is "today" in each city. */
  readonly now: Date;
}

/** Every public page. Pure: the same data, options and moment give the same bytes. */
export function renderPublicPages(data: PublicPagesData, options: PublicPagesOptions): PublicPage[] {
  if (data.formatVersion !== 1) throw new PublicPagesError(`Unknown data format ${data.formatVersion}`);
  if (data.cities.length === 0) throw new PublicPagesError('The data holds no city');
  const origin = options.siteUrl.replace(/\/+$/, '');
  const { festivalYear: year } = data;
  const pages: PublicPage[] = [];
  const updated = `${longDate(data.generatedAt.slice(0, 10))}, ${data.generatedAt.slice(11, 16)} UTC`;

  const today = new Map(
    data.cities.map((city) => {
      const date = localDate(options.now, city.timeZone);
      const day = city.days.find((candidate) => candidate.date === date);
      if (!day)
        throw new PublicPagesError(`The data has no Panchang for ${city.slug} on ${date}; export it again`);
      return [city.slug, day] as const;
    }),
  );
  const todayIn = (city: City) => required(today.get(city.slug), `today for ${city.slug}`);
  const datesOf = (city: City) => {
    const now = utc(todayIn(city).date).getTime();
    return city.days.filter(({ date }) => {
      const distance = (utc(date).getTime() - now) / DAY_MS;
      return distance >= -PAST_DAYS && distance <= COMING_DAYS;
    });
  };
  const term = (key: string) => {
    const entry = data.glossary[key];
    if (!entry) throw new PublicPagesError(`The data does not explain ${key}`);
    return entry;
  };
  const guideLink = (key: string, text = term(key).name) => {
    const guide = GUIDES.find((candidate) => candidate.key === key);
    return guide ? link(`/guide/${guide.slug}/`, text) : escapeHtml(text);
  };

  const add = (page: {
    path: string;
    title: string;
    description: string;
    h1: string;
    trail: readonly (readonly [path: string, name: string])[];
    body: readonly string[];
  }) => {
    const canonical = `${origin}${page.path}`;
    const crumbs = [['/', 'Home'] as const, ...page.trail, [page.path, page.h1] as const];
    const structured = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          '@id': `${canonical}#webpage`,
          url: canonical,
          name: page.title,
          description: page.description,
          inLanguage: 'en',
          dateModified: data.generatedAt,
          isPartOf: { '@id': `${origin}/#website` },
          breadcrumb: { '@id': `${canonical}#breadcrumb` },
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${canonical}#breadcrumb`,
          itemListElement: crumbs.map(([path, name], index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name,
            item: `${origin}${path}`,
          })),
        },
      ],
    };
    const e = escapeHtml;
    pages.push({
      path: page.path,
      title: page.title,
      description: page.description,
      html: `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${e(page.title)} · ${SITE_NAME}</title>
    <meta name="description" content="${e(page.description)}" />
    <link rel="canonical" href="${e(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:title" content="${e(page.title)}" />
    <meta property="og:description" content="${e(page.description)}" />
    <meta property="og:url" content="${e(canonical)}" />
    <meta property="og:image" content="${e(origin)}/og-image.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="color-scheme" content="light dark" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="${e(options.stylesheetHref)}" />
    <script type="application/ld+json">${JSON.stringify(structured).replace(/</g, '\\u003c')}</script>
  </head>
  <body>
    <a class="public-skip" href="#main-content">Skip to main content</a>
    <header class="public-header">
      <a class="public-brand" href="/">${SITE_NAME}</a>
      <nav aria-label="Main">${link('/panchang/', 'Panchang')} ${link(`/hindu-festivals/${year}/`, `Festivals ${year}`)} ${link('/how-it-works', 'How It Works')} ${link('/', 'Sign in')}</nav>
    </header>
    <main id="main-content" class="public-main">
      <nav aria-label="Breadcrumb" class="public-crumbs"><ol>${crumbs
        .map(([path, name], index) =>
          index === crumbs.length - 1
            ? `<li aria-current="page">${e(name)}</li>`
            : `<li>${link(path, name)}</li>`,
        )
        .join('')}</ol></nav>
      <h1>${e(page.h1)}</h1>
      ${page.body.join('\n      ')}
      <p class="public-note">Calculated on ${e(updated)}, from each city's own sunrise and sunset; see ${link('/how-it-works', 'how the Panchang is calculated')}. Traditions and publications can differ by a day or by some minutes. This is general information, not personal advice: read the ${link('/disclaimer', 'disclaimer')}.</p>
    </main>
    <footer class="public-footer"><nav aria-label="Footer">${link('/about', 'About')} ${link('/help', 'Help')} ${link('/contact', 'Contact')} ${link('/privacy', 'Privacy')} ${link('/terms', 'Terms')}</nav><p class="public-note">Place data © <a href="https://www.geonames.org">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)</p></footer>
  </body>
</html>
`,
    });
  };

  const periodsOf = (day: Day, kind: string) => day.periods.filter((period) => period.kind === kind);
  const timeRange = (span: Span, date: string) => `${clock(span.start, date)} to ${clock(span.end, date)}`;
  const timesOf = (day: Day, kind: string) =>
    periodsOf(day, kind)
      .map((period) => timeRange(period, day.date))
      .join(' and ');

  const dayBody = (city: City, day: Day): string[] => {
    const zone = zoneName(city.timeZone, day.date);
    const tithi = day.tithis[0];
    const nakshatra = day.nakshatras[0];
    if (!tithi || !nakshatra)
      throw new PublicPagesError(`${city.slug} ${day.date} has no Tithi or Nakshatra`);
    const rahu = timesOf(day, 'RahuKalam');
    const groups = [
      { title: 'Periods to avoid or treat with caution', wanted: ['Avoid', 'Caution'] },
      { title: 'Favorable periods', wanted: ['Favorable', 'HighlyFavorable'] },
    ];
    return [
      `<p class="public-lead">On ${escapeHtml(longDate(day.date))} in ${escapeHtml(placeOf(city))}, the Tithi at sunrise is ${escapeHtml(tithi.name)} until ${clock(tithi.end, day.date)}, and the Nakshatra is ${escapeHtml(nakshatra.name)} until ${clock(nakshatra.end, day.date)}.${rahu ? ` Rahu Kalam is from ${rahu}.` : ''}</p>`,
      `<p>All times are ${escapeHtml(zone)} (${escapeHtml(city.timeZone)}). A date in brackets means the time falls on another day.</p>`,
      ...(day.festivals.length
        ? [`<h2>Festivals and observances</h2>${list(day.festivals.map(escapeHtml))}`]
        : []),
      `<h2>The five limbs of the day</h2>${table(
        `Panchang for ${fullDate(day.date)} in ${city.name}`,
        ['Limb', 'Value', 'Until'],
        [
          [guideLink('vara'), escapeHtml(day.weekday), clock(day.nextSunrise, day.date)],
          ...LIMBS.flatMap(({ limb, key }) =>
            day[limb].map((span) => [guideLink(key), escapeHtml(span.name), clock(span.end, day.date)]),
          ),
        ],
      )}`,
      `<h2>Sunrise and sunset</h2>${table(
        `Sun times in ${city.name}`,
        ['Event', 'Time'],
        [
          ['Sunrise', clock(day.sunrise, day.date)],
          ['Sunset', clock(day.sunset, day.date)],
        ],
      )}`,
      ...groups.map(({ title, wanted }) => {
        const periods = day.periods
          .filter((period) => wanted.includes(period.classification))
          .toSorted((a, b) => Date.parse(a.start) - Date.parse(b.start));
        return periods.length
          ? `<h2>${title}</h2>${table(
              `${title}, ${shortDate(day.date)}`,
              ['Period', 'From', 'To'],
              periods.map((period) => [
                guideLink(period.kind, period.name),
                clock(period.start, day.date),
                clock(period.end, day.date),
              ]),
            )}`
          : '';
      }),
    ];
  };

  // Cities and dates.
  for (const city of data.cities) {
    const day = todayIn(city);
    const place = placeOf(city);
    const cityPath = `/panchang/${city.slug}/`;
    const cityTrail = [['/panchang/', 'Panchang']] as const;
    const days = datesOf(city);
    const upcoming = days.filter((candidate) => candidate.date > day.date && candidate.festivals.length);
    const months = groupBy(days, (candidate) => candidate.date.slice(0, 7));
    add({
      path: cityPath,
      title: `Today's Panchang in ${place}`,
      description: `Panchang for ${longDate(day.date)} in ${place}: Tithi, Nakshatra, Yoga, Karana, sunrise, sunset, Rahu Kalam and favorable times.`,
      h1: `Today's Panchang in ${place}`,
      trail: cityTrail,
      body: [
        ...dayBody(city, day),
        ...(upcoming.length
          ? [
              `<h2>Coming festivals and observances in ${escapeHtml(city.name)}</h2>${list(
                upcoming
                  .slice(0, 10)
                  .map(
                    (next) =>
                      `${link(`${cityPath}${next.date}/`, fullDate(next.date))}: ${escapeHtml(next.festivals.join(', '))}`,
                  ),
              )}`,
            ]
          : []),
        `<h2>Panchang by date</h2>${[...months.values()]
          .map(
            (month) =>
              `<h3>${escapeHtml(MONTH.format(utc(required(month[0], 'day').date)))}</h3><p class="public-dates">${month
                .map((each) => link(`${cityPath}${each.date}/`, shortDate(each.date)))
                .join(' ')}</p>`,
          )
          .join('')}`,
        `<p>${link('/panchang/', 'Panchang in other cities')} · ${link(`/hindu-festivals/${year}/`, `Hindu festivals ${year}`)}</p>`,
      ],
    });
    days.forEach((each, index) => {
      const previous = days[index - 1];
      const next = days[index + 1];
      add({
        path: `${cityPath}${each.date}/`,
        title: `Panchang ${longDate(each.date)}, ${place}`,
        description: `${fullDate(each.date)} in ${place}: ${each.tithis[0]?.name ?? ''} Tithi, ${each.nakshatras[0]?.name ?? ''} Nakshatra, Rahu Kalam ${timesOf(each, 'RahuKalam')}, sunrise ${clock(each.sunrise, each.date)}.`,
        h1: `Panchang for ${fullDate(each.date)} in ${place}`,
        trail: [...cityTrail, [cityPath, place]],
        body: [
          ...dayBody(city, each),
          `<nav aria-label="Other dates" class="public-pager">${[
            previous ? link(`${cityPath}${previous.date}/`, `← ${shortDate(previous.date)}`) : '',
            link(cityPath, `Today in ${city.name}`),
            next ? link(`${cityPath}${next.date}/`, `${shortDate(next.date)} →`) : '',
          ]
            .filter(Boolean)
            .join(' ')}</nav>`,
        ],
      });
    });
  }

  const byCountry = groupBy(data.cities, (city) => city.country);
  add({
    path: '/panchang/',
    title: "Today's Hindu Panchang by City",
    description: `Today's Tithi, Nakshatra, sunrise and Rahu Kalam in ${data.cities.length} cities in the United States, Canada, the United Kingdom and India, in local time.`,
    h1: "Today's Panchang by city",
    trail: [],
    body: [
      '<p class="public-lead">The Panchang depends on local sunrise and sunset, so the same day has different timings in each city. Choose the city nearest to you.</p>',
      ...[...byCountry].map(
        ([country, cities]) =>
          `<h2>${escapeHtml(country)}</h2>${table(
            `Today in ${country}`,
            ['City', 'Date', 'Tithi at sunrise', 'Nakshatra at sunrise', 'Sunrise', 'Rahu Kalam'],
            cities.map((city) => {
              const day = todayIn(city);
              return [
                link(`/panchang/${city.slug}/`, city.name),
                shortDate(day.date),
                escapeHtml(day.tithis[0]?.name ?? ''),
                escapeHtml(day.nakshatras[0]?.name ?? ''),
                clock(day.sunrise, day.date),
                timesOf(day, 'RahuKalam'),
              ];
            }),
          )}`,
      ),
      `<h2>What the terms mean</h2>${list(GUIDES.map(({ key }) => guideLink(key)))}`,
      '<p>For any other place, for reminders and for a Kundali, create a free account on the <a href="/">home page</a>.</p>',
    ],
  });

  // Guides: the meaning, then today's times in every city.
  for (const guide of GUIDES) {
    const { name, meaning } = term(guide.key);
    const rows = data.cities.map((city) => {
      const day = todayIn(city);
      const value = guide.period
        ? timesOf(day, guide.period) || 'None today'
        : guide.limb
          ? day[guide.limb].map((span) => `${span.name} until ${clock(span.end, day.date)}`).join('; ')
          : day.weekday;
      return [link(`/panchang/${city.slug}/`, placeOf(city)), shortDate(day.date), escapeHtml(value)];
    });
    add({
      path: `/guide/${guide.slug}/`,
      title: `What Is ${name}? Meaning and Today's ${guide.period ? 'Times' : 'Value'}`,
      description: `${name} explained in plain words, with today's ${guide.period ? 'times' : 'value'} in ${data.cities.length} cities in local time.`,
      h1: `What is ${name}?`,
      trail: [['/panchang/', 'Panchang']],
      body: [
        `<p class="public-lead">${escapeHtml(meaning)}</p>`,
        `<h2>${escapeHtml(name)} today</h2>${table(`${name} today, in each city's local time`, ['City', 'Date', name], rows)}`,
        `<h2>Other Panchang terms</h2>${list(GUIDES.filter((other) => other !== guide).map(({ key }) => guideLink(key)))}`,
      ],
    });
  }

  // Festivals of the year.
  const datesIn = (city: City, keys: readonly string[]) =>
    city.festivals
      .filter((entry) => keys.includes(entry.key))
      .toSorted((a, b) => a.date.localeCompare(b.date))
      .filter((entry, index, all) => entry.date !== all[index - 1]?.date);
  const yearPath = `/hindu-festivals/${year}/`;
  const yearTrail = [[yearPath, `Festivals ${year}`]] as const;
  const named = Object.entries(data.festivals)
    .filter(([, festival]) => festival.category === 'festival')
    .map(([key, festival]) => {
      const dates = [
        ...new Set(data.cities.flatMap((city) => datesIn(city, [key]).map((entry) => entry.date))),
      ].toSorted();
      return { key, ...festival, dates, first: required(dates[0], `date for ${key}`), slug: slugOf(key) };
    })
    .toSorted((a, b) => a.first.localeCompare(b.first) || a.name.localeCompare(b.name));
  /** Two festivals can share a name (Hanuman Jayanti has a North Indian and a Telugu date). */
  const nameCount = groupBy(named, (festival) => festival.name);
  const titleOf = (festival: (typeof named)[number]) =>
    (nameCount.get(festival.name)?.length ?? 0) > 1
      ? `${festival.name} (${shortDate(festival.first)})`
      : festival.name;
  const dateText = (dates: readonly string[]) => dates.map(shortDate).join(' or ');

  for (const festival of named) {
    const name = titleOf(festival);
    const lead =
      festival.dates.length === 1
        ? `${name} is on ${fullDate(festival.first)} in all ${data.cities.length} cities listed here.`
        : `${name} falls on ${festival.dates.map(fullDate).join(' or ')}, depending on where you live.`;
    add({
      path: `${yearPath}${festival.slug}/`,
      title: `${name} ${year}: Date and Timings`,
      description: `${festival.dates.length === 1 ? lead : `${name} falls on ${dateText(festival.dates)}, ${year}, depending on where you live.`} Local timings for cities in the US, Canada, the UK and India.`,
      h1: `${name} ${year}`,
      trail: yearTrail,
      body: [
        `<p class="public-lead">${escapeHtml(lead)}</p>`,
        `<p>${escapeHtml(festival.description)}</p>`,
        `<h2>Date in each city</h2>${table(
          `${name} ${year}, in each city's local time`,
          ['City', 'Date', 'Lunar day or solar event begins', 'Ends'],
          data.cities.flatMap((city) =>
            datesIn(city, [festival.key]).map((entry) => [
              link(`/panchang/${city.slug}/`, placeOf(city)),
              fullDate(entry.date),
              entry.start ? clock(entry.start, entry.date) : 'Not timed',
              entry.end && entry.end !== entry.start ? clock(entry.end, entry.date) : 'Not timed',
            ]),
          ),
        )}`,
        ...(festival.dates.length > 1
          ? [
              '<p>The dates differ because a festival follows the lunar day at a set moment, such as sunrise or evening, and that moment comes at a different time in each city.</p>',
            ]
          : []),
        `<p>${link(yearPath, `All Hindu festivals in ${year}`)}</p>`,
      ],
    });
  }

  for (const monthly of MONTHLY) {
    const perCity = data.cities.map((city) => ({ city, dates: datesIn(city, monthly.keys) }));
    for (const { city, dates } of perCity) {
      const moments = [`${year}-01-01`, ...dates.map((entry) => entry.date), `${year}-12-31`].map((date) =>
        utc(date).getTime(),
      );
      const longest = Math.max(
        ...moments.slice(1).map((moment, index) => moment - (moments[index] ?? moment)),
      );
      if (longest > monthly.gap * 86_400_000)
        throw new PublicPagesError(`${monthly.name}: a date is missing for ${city.slug}`);
    }
    const label = (entry: FestivalDate) => {
      const name = data.festivals[entry.key]?.name ?? entry.key;
      return `${WEEKDAY.format(utc(entry.date))}${name === monthly.name ? '' : ` (${name})`}`;
    };
    add({
      path: `${yearPath}${monthly.slug}/`,
      title: `${monthly.name} Dates ${year}`,
      description: `All ${monthly.name} dates in ${year} for cities in the US, Canada, the UK and India.`,
      h1: `${monthly.name} dates ${year}`,
      trail: yearTrail,
      body: [
        `<p class="public-lead">${escapeHtml(monthly.about)}</p>`,
        ...perCity.map(
          ({ city, dates }) =>
            `<h2>${escapeHtml(placeOf(city))}</h2><p>${dates.map((entry) => escapeHtml(label(entry))).join(' · ')}</p>`,
        ),
        `<p>${link(yearPath, `All Hindu festivals in ${year}`)}</p>`,
      ],
    });
  }

  add({
    path: yearPath,
    title: `Hindu Festivals ${year}: Dates and Timings`,
    description: `Hindu festival dates in ${year}, from Makar Sankranti to Diwali, with local dates and timings for cities in the US, Canada, the UK and India.`,
    h1: `Hindu festivals ${year}`,
    trail: [],
    body: [
      '<p class="public-lead">Festival dates follow the Moon and the Sun at your location, so a festival can fall on different days in India and in North America. Open a festival to see the date and timings in each city.</p>',
      `<h2>Every month</h2>${list(MONTHLY.map(({ slug, name }) => link(`${yearPath}${slug}/`, `${name} dates ${year}`)))}`,
      `<h2>Festivals in date order</h2>${table(
        `Hindu festivals ${year}`,
        ['Festival', 'Date', 'About'],
        named.map((festival) => [
          link(`${yearPath}${festival.slug}/`, titleOf(festival)),
          dateText(festival.dates),
          escapeHtml(festival.description),
        ]),
      )}`,
      `<p>${link('/panchang/', "Today's Panchang by city")}</p>`,
    ],
  });

  const seen = new Set<string>();
  for (const { path } of pages) {
    if (seen.has(path)) throw new PublicPagesError(`Two pages for ${path}`);
    seen.add(path);
  }
  return pages;
}

/** Reads the data file a deployment named and renders every page. Fails loudly: a switched-on site never ships without. */
export function loadPublicPages(file: string, options: PublicPagesOptions): PublicPage[] {
  const bytes = readFileSync(file);
  const text = (file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8');
  const data = JSON.parse(text) as PublicPagesData;
  const warning = renewalWarning(data, options.now);
  if (warning) console.log(`::warning title=Public Panchang data::${warning}`);
  return renderPublicPages(data, options);
}

/** Said in good time, because a deployment stops once the data no longer reaches today. */
export function renewalWarning(data: PublicPagesData, now: Date): string | undefined {
  const last = data.cities.map((city) => city.days.at(-1)?.date ?? '').toSorted()[0] ?? '';
  const left = Math.floor((utc(last).getTime() - now.getTime()) / DAY_MS);
  return left >= RENEW_BEFORE_DAYS
    ? undefined
    : `The data ends on ${last}. Export it again (README.md, "Public Panchang pages").`;
}

/** Writes `<path>/index.html` for each page into `out`. */
export function writePublicPages(out: string, pages: readonly PublicPage[]): void {
  for (const page of pages) {
    const directory = join(out, page.path);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'index.html'), page.html);
  }
}
