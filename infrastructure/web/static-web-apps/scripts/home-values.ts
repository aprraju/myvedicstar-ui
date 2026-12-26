/**
 * The home page's Panchang as plain HTML, for crawlers that do not run JavaScript (most AI crawlers). The app replaces it
 * with its own tiles when it starts.
 *
 * Every city has two dates, its own today and tomorrow, each named in full. So the page still holds the right day until
 * the next daily refresh (web.yml), wherever the reader is. Limbs are those from the day's sunrise on.
 */
import { rahuKalamRows, US_CITIES } from '../../../../apps/web/src/features/home/rahu-kalam-week.ts';
import { addDays, formatTime, todayIn } from '../../../../packages/date-time/src/index.ts';
import { en } from '../../../../packages/localization/src/catalogs/en.ts';
import { COUNTRIES, daysOf, type Period, type Span, zoneLabel } from './daily-panchang.ts';

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const longDate = (date: string) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

const monthDay = (date: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** The section's HTML, or one city's (`only`) for its own page. Nothing when the data does not reach today. */
export function homeValuesHtml(now: number, only?: string): string {
  const all = COUNTRIES.flatMap((country) => country.cities);
  const cities = all
    .filter(({ id }) => !only || id === only)
    .flatMap((city) => {
      const { timeZone } = city;
      const today = todayIn(timeZone, now);
      const dates = [today, addDays(today, 1)];
      const days = daysOf(city.id).filter(({ date }) => dates.includes(date));
      return days.map((day) => {
        const time = (instant: string) => {
          // Plain spaces: the formatter puts a narrow no-break space before AM and PM.
          const text = formatTime(instant, { timeZone, locale: 'en' }).replace(/\s/g, ' ');
          const date = todayIn(timeZone, Date.parse(instant));
          return date === day.date ? text : `${text} on ${monthDay(date)}`;
        };
        const limbs = (items: readonly Span[]) =>
          items
            .filter(({ start }) => Date.parse(start) < Date.parse(day.nextSunrise))
            .map(({ name, end }) => `${name} until ${time(end)}`)
            .join(', then ');
        const periods = (items: readonly Period[]) =>
          [...items]
            .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
            .map(({ name, start, end }) => `${name} ${time(start)} – ${time(end)}`)
            .join('; ');
        const rows = [
          ['Tithi', limbs(day.tithis)],
          ['Nakshatra', limbs(day.nakshatras)],
          ['Yoga', limbs(day.yogas)],
          ['Karana', limbs(day.karanas)],
          ['Sunrise', time(day.sunrise)],
          ['Sunset', time(day.sunset)],
          ['Auspicious times', periods(day.auspiciousPeriods)],
          ['Times to avoid', periods(day.inauspiciousPeriods)],
        ].filter(([, value]) => value);
        const heading = `Panchang for ${longDate(day.date)} in ${city.name} (${zoneLabel(timeZone, day.sunrise)})`;
        const tag = only ? 'h2' : 'h3';
        return `<${tag}>${escapeHtml(heading)}</${tag}><ul>${rows
          .map(([label, value]) => `<li>${label}: ${escapeHtml(value as string)}</li>`)
          .join('')}</ul>`;
      });
    });
  if (cities.length === 0) return '';
  if (only) return cities.join('\n        ');
  return ['<h2>Panchang by city</h2>', '<p>All times are local to the city.</p>', ...cities].join(
    '\n        ',
  );
}

/** The table of the Rahu Kalam guide: seven days from today in the four US time zones. The app shows the same one. */
export function rahuKalamWeekHtml(now: number): string {
  const first = todayIn('America/New_York', now);
  const dates = Array.from({ length: 7 }, (_, index) => addDays(first, index));
  const rows = rahuKalamRows(
    US_CITIES.map((city) => daysOf(city.id)),
    dates,
  );
  if (rows.length === 0) return '';
  const zone = (key: string) => en.home.panchang.zones[key.split('.').at(-1) as 'eastern'];
  const head = US_CITIES.map((city) => `<th>${zone(city.zone)} (${city.name})</th>`).join('');
  const body = rows.map(({ date, periods }) => {
    const cells = US_CITIES.map(({ timeZone }, index) => {
      const time = (instant: string) => formatTime(instant, { timeZone, locale: 'en' }).replace(/\s/g, ' ');
      const period = periods[index];
      return `<td>${period ? `${time(period.start)} – ${time(period.end)}` : ''}</td>`;
    });
    return `<tr><th>${longDate(date)}</th>${cells.join('')}</tr>`;
  });
  const { rahuWeek, date } = en.pages.learn;
  return `<table><caption>${escapeHtml(rahuWeek)}</caption><tr><th>${date}</th>${head}</tr>${body.join('')}</table>`;
}
