import { describe, expect, it } from 'vitest';

import { kundaliAshtakavargaSchema } from './kundali-ashtakavarga';
import { bhavaAspectsSchema, kundaliBhavasSchema } from './kundali-bhavas';
import { type DivisionalChartResponse, divisionalChartResponseSchema } from './kundali-charts';
import { kundaliVargasSchema, shodashvargaValues } from './kundali-vargas';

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

const chart = (divisional: DivisionalChartResponse['divisional']): DivisionalChartResponse => ({
  divisional,
  method: divisional,
  houses: signs.map((sign) => ({ sign, placements: [] })),
  precision: { status: 'computed' },
});

describe('shodashvarga contract', () => {
  it('names every one of the sixteen vargas in the chart enum', () => {
    for (const varga of shodashvargaValues) {
      expect(divisionalChartResponseSchema.safeParse(chart(varga)).success).toBe(true);
    }
  });

  it('accepts all sixteen, with a provisional D60, and refuses duplicates and the Chalit', () => {
    const vargas = shodashvargaValues.map((varga) =>
      varga === 'D60'
        ? { ...chart(varga), precision: { status: 'approximate' as const, reason: 'provisional-divisional' } }
        : chart(varga),
    );
    expect(kundaliVargasSchema.safeParse({ vargas }).success).toBe(true);
    expect(kundaliVargasSchema.safeParse({ vargas: [chart('D9'), chart('D9')] }).success).toBe(false);
    expect(kundaliVargasSchema.safeParse({ vargas: [chart('BhavaChalit')] }).success).toBe(false);
    expect(kundaliVargasSchema.safeParse({ vargas: [] }).success).toBe(false);
  });
});

const bhavas = signs.map((sign, index) => ({
  number: index + 1,
  startLongitude: (index * 30 + 345) % 360,
  startSign: signs[(index + 11) % 12] ?? sign,
  midLongitude: index * 30,
  midSign: sign,
  endLongitude: index * 30 + 15,
  endSign: sign,
  planets: index === 0 ? ['Sun'] : [],
}));

describe('bhavas contract', () => {
  it('accepts a computed section with twelve bhavas and madhya aspects', () => {
    const parsed = kundaliBhavasSchema.safeParse({
      availability: 'computed',
      houseSystem: 'equal-from-lagna',
      rulesVersion: 'bhava-equal-1',
      bhavas,
      aspects: {
        rulesVersion: 'drishti-bphs-26',
        rows: [{ planet: 'Jupiter', nature: 'benefic', virupas: Array.from({ length: 12 }, () => 30) }],
        unsupported: [{ planet: 'Rahu', reason: 'rule-not-implemented' }],
      },
    });
    expect(parsed.success).toBe(true);
  });

  it('holds aspect rows to 0..60 virupas strictly, but scopes a failure to the row', () => {
    const rows = [
      { planet: 'Jupiter', nature: 'benefic', virupas: Array.from({ length: 12 }, () => 30) },
      { planet: 'Saturn', nature: 'malefic', virupas: [69.23, ...Array.from({ length: 11 }, () => 0)] },
    ];
    const aspects = { rulesVersion: 'drishti-bphs-26-sphuta-1', rows, unsupported: [] };
    expect(bhavaAspectsSchema.safeParse(aspects).success).toBe(false);
    const parsed = kundaliBhavasSchema.safeParse({
      availability: 'computed',
      houseSystem: 'equal-from-lagna',
      rulesVersion: 'bhava-equal-1',
      bhavas,
      aspects,
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.bhavas).toHaveLength(12);
    expect(parsed.data?.aspects?.rows.map((row) => row.planet)).toEqual(['Jupiter']);
    expect(parsed.data?.aspects?.rejected).toEqual(['Saturn']);
  });

  it('requires a reason when not computed, and refuses misnumbered or double placements', () => {
    expect(
      kundaliBhavasSchema.safeParse({ availability: 'unsupported', houseSystem: 'equal-from-lagna' }).success,
    ).toBe(false);
    expect(
      kundaliBhavasSchema.safeParse({
        availability: 'unsupported',
        reason: 'birth-time-unknown',
        houseSystem: 'equal-from-lagna',
      }).success,
    ).toBe(true);
    const swapped = [bhavas[1], bhavas[0], ...bhavas.slice(2)];
    expect(
      kundaliBhavasSchema.safeParse({
        availability: 'computed',
        houseSystem: 'equal-from-lagna',
        rulesVersion: 'v',
        bhavas: swapped,
      }).success,
    ).toBe(false);
    const doubled = bhavas.map((bhava) => ({ ...bhava, planets: ['Sun'] }));
    expect(
      kundaliBhavasSchema.safeParse({
        availability: 'computed',
        houseSystem: 'equal-from-lagna',
        rulesVersion: 'v',
        bhavas: doubled,
      }).success,
    ).toBe(false);
  });
});

describe('prastharashtakavarga', () => {
  const contributors = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'ascendant'] as const;
  // Sun's bhinna as one bindu per contributor in the first eight signs: each column sums to 1 there.
  const matrix = contributors.map((contributor, row) => ({
    contributor,
    bindus: Array.from({ length: 12 }, (_, sign) => (sign === row ? 1 : 0)),
  }));
  const sunRow = Array.from({ length: 12 }, (_, sign) => (sign < 8 ? 1 : 0));
  const base = {
    availability: 'computed',
    rulesVersion: 'v',
    bhinna: [{ planet: 'sun', bindus: sunRow, total: 8 }],
    sarva: sunRow,
    totals: { perPlanet: { sun: 8 }, grandTotal: 8 },
    legend: { version: 'v', name: 'Sarvashtakavarga' },
  };

  it('accepts a matrix whose columns reconcile to the bhinna row', () => {
    expect(
      kundaliAshtakavargaSchema.safeParse({ ...base, prastara: [{ planet: 'sun', contributors: matrix }] })
        .success,
    ).toBe(true);
    expect(kundaliAshtakavargaSchema.safeParse(base).success).toBe(true);
  });

  it('refuses a matrix that does not reconcile', () => {
    const broken = matrix.map((entry, row) =>
      row === 0 ? { ...entry, bindus: entry.bindus.map(() => 1) } : entry,
    );
    expect(
      kundaliAshtakavargaSchema.safeParse({ ...base, prastara: [{ planet: 'sun', contributors: broken }] })
        .success,
    ).toBe(false);
  });
});
