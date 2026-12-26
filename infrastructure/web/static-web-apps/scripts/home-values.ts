/**
 * The home page's Panchang as plain HTML, for crawlers that do not run JavaScript (most AI crawlers). The app replaces it
 * with its own tiles when it starts.
 *
 * Every city has two dates, its own today and tomorrow, each named in full. So the page still holds the right day until
 * the next daily refresh (web.yml), wherever the reader is. Limbs are those from the day's sunrise on.
 */
import { addDays, formatTime, todayIn } from '../../../../packages/date-time/src/index.ts';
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

/** The section's HTML, or nothing when the data does not reach today. */
export function homeValuesHtml(now: number): string {
  const cities = COUNTRIES.flatMap((country) => country.cities).flatMap((city) => {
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
      return `<h3>${escapeHtml(heading)}</h3><ul>${rows
        .map(([label, value]) => `<li>${label}: ${escapeHtml(value as string)}</li>`)
        .join('')}</ul>`;
    });
  });
  if (cities.length === 0) return '';
  return ['<h2>Panchang by city</h2>', '<p>All times are local to the city.</p>', ...cities].join(
    '\n        ',
  );
}
