import type { DivisionalChartResponse, KundaliGochar } from '@myvedicstar/contracts';

const SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;

/** `12°34′` within the sign, from a sidereal longitude. Presentation only: the longitude is the engine's. */
export function degreeInSign(longitude: number): string {
  const within = longitude % 30;
  const degrees = Math.floor(within);
  const minutes = Math.floor((within - degrees) * 60);
  return `${degrees}°${String(minutes).padStart(2, '0')}′`;
}

/**
 * The transit sky drawn in the chart's own shape: each graha in the sign it transits, with the natal Lagna as the
 * first house so the houses read from the birth chart. Only a re-arrangement of the gochar payload; nothing computed.
 */
export function transitChart(section: KundaliGochar): DivisionalChartResponse {
  return {
    divisional: 'D1',
    method: 'gochar',
    houses: SIGNS.map((sign) => ({
      sign,
      placements: section.grahas
        .filter((graha) => graha.sign === sign)
        .map((graha) => ({ planet: graha.graha, sign, degree: graha.longitude % 30 })),
    })),
    precision: { status: 'computed' },
    ...(section.natalLagnaSign !== undefined ? { ascendantSign: section.natalLagnaSign } : {}),
  };
}

/** The birth chart counted from the Moon's sign: the same placements, a different first house. */
export function chandraChart(rasi: DivisionalChartResponse): DivisionalChartResponse | null {
  const moon = rasi.houses
    .flatMap((house) => house.placements)
    .find((placement) => placement.planet === 'Moon');
  return moon ? { ...rasi, ascendantSign: moon.sign } : null;
}
