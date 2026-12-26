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

export type HomeCity = (typeof HOME_CITIES)[number];

interface Place {
  timeZone: string;
  latitude?: number;
  longitude?: number;
}

/** Minutes east of UTC at `now`. */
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
 * The city to show first: the one whose clock is closest to the visitor's, and among those the nearest one when the
 * place is known. Comparing clocks also covers Arizona, Canada and older zone names such as Asia/Calcutta.
 */
export function cityFor({ timeZone, latitude, longitude }: Place, now: number): HomeCity {
  const own = offsetOf(timeZone, now);
  const distance = (city: HomeCity): number => {
    const clock = Math.abs(offsetOf(city.timeZone, now) - own);
    const away =
      latitude === undefined || longitude === undefined
        ? 0
        : Math.hypot(city.latitude - latitude, city.longitude - longitude);
    // Degrees apart never reach 1,000, so they only decide between cities with the same clock.
    return Math.min(clock, 1440 - clock) * 1000 + away;
  };
  return HOME_CITIES.reduce<HomeCity>(
    (best, city) => (distance(city) < distance(best) ? city : best),
    HOME_CITIES[0],
  );
}
