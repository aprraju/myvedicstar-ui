import { describe, expect, it } from 'vitest';

import { kundaliJaiminiSchema, kundaliUpagrahasSchema } from './kundali-jaimini';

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
const chart = (first: string) => ({
  houses: signs.map((sign) => ({ sign, placements: [] })),
  ascendantSign: first,
});
const karakas = [
  'atmakaraka',
  'amatyakaraka',
  'bhratrikaraka',
  'matrikaraka',
  'putrakaraka',
  'gnatikaraka',
  'darakaraka',
].map((karaka, index) => ({ karaka, planet: 'sun', degreesInSign: 29 - index }));
const padas = signs.map((sign, index) => ({
  pada: `A${index + 1}`,
  house: index + 1,
  sign,
  lord: 'mars',
  exception: index === 0,
}));

const jaimini = {
  availability: 'computed',
  karakaScheme: 'seven-karaka',
  padaRules: 'BPHS 29',
  karakas,
  karakamsaSign: 'Leo',
  karakamsaChart: chart('Leo'),
  swamsaChart: chart('Leo'),
  arudhaPadas: padas,
  arudhaChart: chart('Aries'),
};

describe('kundaliJaiminiSchema', () => {
  it('accepts a complete section', () => {
    expect(kundaliJaiminiSchema.safeParse(jaimini).success).toBe(true);
  });
  it('accepts the Atmakaraka alone, under either karaka scheme', () => {
    const { karakas: _karakas, ...rest } = jaimini;
    for (const karakaScheme of ['bphs-7', 'bphs-8']) {
      const value = { ...rest, karakaScheme, atmakaraka: { planet: 'rahu', degreesInSign: 30 } };
      expect(kundaliJaiminiSchema.safeParse(value).success).toBe(true);
    }
    expect(kundaliJaiminiSchema.safeParse(rest).success).toBe(false);
  });
  it('rejects a section missing a pada or a chart', () => {
    expect(kundaliJaiminiSchema.safeParse({ ...jaimini, arudhaPadas: padas.slice(1) }).success).toBe(false);
    expect(kundaliJaiminiSchema.safeParse({ ...jaimini, swamsaChart: undefined }).success).toBe(false);
  });
  it('rejects a pada label outside A1..A12', () => {
    const bad = [{ ...padas[0], pada: 'A13' }, ...padas.slice(1)];
    expect(kundaliJaiminiSchema.safeParse({ ...jaimini, arudhaPadas: bad }).success).toBe(false);
  });
});

const point = (name: string, basis: string) => ({
  name,
  basis,
  longitude: 143.3,
  sign: 'Leo',
  degree: 23.3,
  nakshatra: 'Purva Phalguni',
  pada: 3,
});
const sunBased = ['dhuma', 'vyatipata', 'parivesha', 'indrachapa', 'upaketu'].map((n) => point(n, 'sun'));

describe('kundaliUpagrahasSchema', () => {
  it('accepts all seven, or five with the reason Gulika and Mandi are absent', () => {
    const base = { availability: 'computed', rules: 'BPHS 3', chart: chart('Aries') };
    const all = [...sunBased, point('gulika', 'time'), point('mandi', 'time')];
    expect(kundaliUpagrahasSchema.safeParse({ ...base, upagrahas: all }).success).toBe(true);
    expect(
      kundaliUpagrahasSchema.safeParse({
        ...base,
        upagrahas: sunBased,
        timeBasedReason: 'no-sunrise-or-sunset',
      }).success,
    ).toBe(true);
    expect(kundaliUpagrahasSchema.safeParse({ ...base, upagrahas: sunBased }).success).toBe(false);
  });
});
