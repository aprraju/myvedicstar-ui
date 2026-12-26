import type { MessageKey } from '@myvedicstar/localization';

/**
 * The cities whose times the public home page can show: one for each time zone of the mainland United States, and four
 * in India. Their data is in `panchang-data/` (made by `npm run export:home` in the myvedicday repository, which has the
 * same list).
 */
export const HOME_CITIES = [
  {
    id: 'new-york',
    name: 'New York',
    latitude: 40.71,
    longitude: -74.01,
    timeZone: 'America/New_York',
    zone: 'home.panchang.zones.eastern',
  },
  {
    id: 'dallas',
    name: 'Dallas',
    latitude: 32.78,
    longitude: -96.8,
    timeZone: 'America/Chicago',
    zone: 'home.panchang.zones.central',
  },
  {
    id: 'denver',
    name: 'Denver',
    latitude: 39.74,
    longitude: -104.99,
    timeZone: 'America/Denver',
    zone: 'home.panchang.zones.mountain',
  },
  {
    id: 'los-angeles',
    name: 'Los Angeles',
    latitude: 34.05,
    longitude: -118.24,
    timeZone: 'America/Los_Angeles',
    zone: 'home.panchang.zones.pacific',
  },
  { id: 'hyderabad', name: 'Hyderabad', latitude: 17.385, longitude: 78.487, timeZone: 'Asia/Kolkata' },
  { id: 'bengaluru', name: 'Bengaluru', latitude: 12.97, longitude: 77.59, timeZone: 'Asia/Kolkata' },
  { id: 'chennai', name: 'Chennai', latitude: 13.08, longitude: 80.27, timeZone: 'Asia/Kolkata' },
  { id: 'mumbai', name: 'Mumbai', latitude: 19.07, longitude: 72.88, timeZone: 'Asia/Kolkata' },
] as const satisfies readonly {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  zone?: MessageKey;
}[];

const [NEW_YORK, , , , HYDERABAD] = HOME_CITIES;

export type HomeCity = (typeof HOME_CITIES)[number];

interface Place {
  timeZone: string;
  latitude?: number;
  longitude?: number;
}

/** Minutes east of UTC at `now`. Throws for a zone the browser does not know. */
function offsetOf(timeZone: string, now: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  const local = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'));
  return Math.round((local - now) / 60_000);
}

/**
 * The city to show first. A visitor in one of the cities' time zones gets that zone, and the nearest of its cities when
 * the place is known. Elsewhere in the Americas it is the United States city whose clock is closest (so Arizona and
 * Canada get the right one), and in the rest of the world the first city in India, whatever the season.
 */
export function cityFor({ timeZone, latitude, longitude }: Place, now: number): HomeCity {
  // Older browsers call it Asia/Calcutta.
  const zone = timeZone === 'Asia/Calcutta' ? 'Asia/Kolkata' : timeZone;
  const sameZone = HOME_CITIES.filter((city) => city.timeZone === zone);
  if (sameZone.length > 0) {
    return closest(sameZone, (city) =>
      latitude === undefined || longitude === undefined
        ? 0
        : Math.hypot(city.latitude - latitude, city.longitude - longitude),
    );
  }
  const american = HOME_CITIES.filter((city) => city.timeZone.startsWith('America/'));
  if (/^(America|US|Canada)\/|^Pacific\/Honolulu$/.test(zone)) {
    try {
      const own = offsetOf(zone, now);
      return closest(american, (city) => Math.abs(offsetOf(city.timeZone, now) - own));
    } catch {
      return NEW_YORK;
    }
  }
  // No usable zone at all, such as Etc/Unknown or UTC.
  if (!/^[A-Z][A-Za-z]+\//.test(zone) || zone.startsWith('Etc/')) return NEW_YORK;
  return HYDERABAD;
}

function closest(cities: readonly HomeCity[], distance: (city: HomeCity) => number): HomeCity {
  return cities.reduce((best, city) => (distance(city) < distance(best) ? city : best));
}
