import { type DivisionalChartResponse, type KundaliVargas, shodashvargaValues } from '@myvedicstar/contracts';

/** Synthetic chart (no real person): the sign each body occupies, the same in every varga for simplicity except D9. */
const signs = [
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
];

const placementsFor = (varga: string): Record<string, string> =>
  varga === 'D9'
    ? { Sun: 'Leo', Moon: 'Pisces', Mars: 'Aries' }
    : { Sun: 'Aries', Moon: 'Cancer', Mars: 'Libra' };

function varga(divisional: (typeof shodashvargaValues)[number]): DivisionalChartResponse {
  const placed = placementsFor(divisional);
  const provisional = divisional === 'D60';
  return {
    divisional,
    method: divisional === 'D9' ? 'Navamsa' : divisional === 'D60' ? 'Shashtiamsa' : divisional,
    houses: signs.map((sign) => ({
      sign,
      placements: Object.entries(placed)
        .filter(([, s]) => s === sign)
        .map(([planet]) => ({ planet, sign, degree: 12.5 })),
    })),
    precision: provisional
      ? { status: 'approximate', reason: 'provisional-divisional' }
      : { status: 'computed' },
    ...(provisional ? {} : { ascendantSign: divisional === 'D9' ? 'Virgo' : 'Taurus' }),
  };
}

export const vargasComputed: KundaliVargas = { vargas: shodashvargaValues.map(varga) };
