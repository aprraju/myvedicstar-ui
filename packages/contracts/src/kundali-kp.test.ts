import { describe, expect, it } from 'vitest';

import { kundaliKpRulingPlanetsSchema, kundaliKpSchema } from './kundali-kp';

const lords = { signLord: 'mars', starLord: 'ketu', subLord: 'venus', subSubLord: 'sun' } as const;
const point = (house: number, planet?: string) => ({
  ...(planet ? { planet } : {}),
  longitude: 12.5,
  sign: 'Aries',
  nakshatra: 'Ashwini',
  pada: 4,
  house,
  ...lords,
});
const planets = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];

const computed = {
  availability: 'computed',
  ayanamsa: 'Krishnamurti',
  ayanamsaDegrees: 24.13,
  houseSystem: 'Placidus',
  nodeConvention: 'MeanNode',
  planets: planets.map((planet, index) => point((index % 12) + 1, planet)),
  cusps: Array.from({ length: 12 }, (_, index) => point(index + 1)),
  houseSignificators: Array.from({ length: 12 }, (_, index) => ({
    house: index + 1,
    levels: [[], ['sun'], ['moon'], ['mars']],
  })),
  planetSignificators: planets.map((planet) => ({
    planet,
    starLord: 'ketu',
    levels: [[1], [2], [], [3, 4]],
  })),
};

describe('kundaliKpSchema', () => {
  it('accepts a complete computed chart', () => {
    expect(kundaliKpSchema.safeParse(computed).success).toBe(true);
  });

  it('rejects a computed chart missing a cusp', () => {
    expect(kundaliKpSchema.safeParse({ ...computed, cusps: computed.cusps.slice(1) }).success).toBe(false);
  });

  it('rejects a significator row without all four levels', () => {
    const houseSignificators = [{ house: 1, levels: [[], []] }, ...computed.houseSignificators.slice(1)];
    expect(kundaliKpSchema.safeParse({ ...computed, houseSignificators }).success).toBe(false);
  });

  it('accepts an unsupported section that carries only its conventions and a reason', () => {
    const withheld = {
      availability: 'unsupported',
      reason: 'birth-time-unknown',
      ayanamsa: 'Krishnamurti',
      houseSystem: 'Placidus',
      nodeConvention: 'MeanNode',
    };
    expect(kundaliKpSchema.safeParse(withheld).success).toBe(true);
    expect(kundaliKpSchema.safeParse({ ...withheld, reason: undefined }).success).toBe(false);
  });
});

describe('kundaliKpRulingPlanetsSchema', () => {
  it('accepts ruling planets without an ascendant when it is named as withheld', () => {
    const parsed = kundaliKpRulingPlanetsSchema.safeParse({
      at: '2026-12-22T10:00:00+05:30',
      timezoneId: 'Asia/Kolkata',
      moon: { longitude: 100, sign: 'Cancer', nakshatra: 'Pushya', pada: 2, ...lords },
      dayLord: 'mars',
      rulingPlanets: ['mars', 'ketu', 'venus'],
      unsupported: [{ path: 'ascendant', reason: 'unvalidated-reference' }],
    });
    expect(parsed.success).toBe(true);
  });
});
