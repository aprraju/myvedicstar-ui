import type { DivisionalChartResponse, KundaliBhavas } from '@myvedicstar/contracts';

/**
 * The Chalit chart as a chart payload the renderer already draws: one house per bhava, keyed by the sign of its madhya
 * (equal bhavas from the Lagna have one madhya per sign), holding the grahas the server placed in that bhava. The
 * Lagna's house is the 1st bhava's. Nothing is computed here: placement is the server's.
 */
export function chalitChart(section: KundaliBhavas): DivisionalChartResponse | null {
  const bhavas = section.bhavas;
  if (section.availability !== 'computed' || !bhavas) return null;

  const signs = bhavas.map((bhava) => bhava.midSign);
  if (new Set(signs).size !== 12) return null;

  // The renderer expects zodiac order from Aries; rotate the bhavas so the one whose madhya is in Aries comes first.
  const aries = signs.indexOf('Aries');
  if (aries < 0) return null;
  const ordered = [...bhavas.slice(aries), ...bhavas.slice(0, aries)];

  return {
    divisional: 'BhavaChalit',
    method: 'Bhava Chalit',
    houses: ordered.map((bhava) => ({
      sign: bhava.midSign,
      placements: bhava.planets.map((planet) => ({ planet, sign: bhava.midSign, degree: 0 })),
    })),
    precision: { status: 'computed' },
    ascendantSign: bhavas[0]?.midSign,
  };
}
