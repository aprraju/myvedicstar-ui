import { describe, expect, it } from 'vitest';

import {
  type DivisionalChartResponse,
  divisionalChartResponseSchema,
  isChartDrawable,
  isChartProvisional,
} from './kundali-charts';

const houses = ['Aries', 'Taurus'].map((sign) => ({ sign, placements: [] }));

const computed: DivisionalChartResponse = {
  divisional: 'D1',
  method: 'Rasi',
  houses,
  precision: { status: 'computed' },
};

describe('kundali charts contract', () => {
  it('accepts an optional ascendantSign and still accepts a payload without one', () => {
    expect(divisionalChartResponseSchema.parse({ ...computed, ascendantSign: 'Taurus' }).ascendantSign).toBe(
      'Taurus',
    );
    expect(divisionalChartResponseSchema.parse(computed).ascendantSign).toBeUndefined();
    expect(() => divisionalChartResponseSchema.parse({ ...computed, ascendantSign: '' })).toThrow();
    expect(() => divisionalChartResponseSchema.parse({ ...computed, ascendantSign: null })).toThrow();
  });

  it('draws computed charts and provisional divisions, nothing else', () => {
    const provisional: DivisionalChartResponse = {
      ...computed,
      divisional: 'D60',
      precision: { status: 'approximate', reason: 'provisional-divisional' },
    };
    expect(isChartDrawable(computed)).toBe(true);
    expect(isChartDrawable(provisional)).toBe(true);
    expect(isChartProvisional(provisional)).toBe(true);
    expect(isChartProvisional(computed)).toBe(false);

    expect(isChartDrawable({ ...provisional, houses: [] })).toBe(false);
    expect(
      isChartDrawable({ ...computed, precision: { status: 'approximate', reason: 'engine-unavailable' } }),
    ).toBe(false);
    expect(
      isChartDrawable({
        ...computed,
        precision: { status: 'unvalidated-reference', reason: 'not-implemented' },
      }),
    ).toBe(false);
    expect(isChartDrawable(undefined)).toBe(false);
  });
});
