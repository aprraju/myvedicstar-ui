import { describe, expect, it } from 'vitest';

import { dashaSpan, dms } from './overview-format';

describe('overview formatting', () => {
  it('prints degrees within a sign as D°M′S″ without rounding up', () => {
    expect(dms(18.42)).toBe('18°25′12″');
    expect(dms(0)).toBe('0°00′00″');
    expect(dms(29.99999)).toBe('29°59′59″');
  });

  it('splits a dasha span into Vimshottari years, months and days', () => {
    // 7 years of 365.25 days.
    expect(dashaSpan('2000-01-01T00:00:00Z', '2006-12-31T18:00:00Z')).toEqual({
      years: 7,
      months: 0,
      days: 0,
    });
    expect(dashaSpan('2000-01-01T00:00:00Z', '2000-03-15T00:00:00Z')).toEqual({
      years: 0,
      months: 2,
      days: 13,
    });
    expect(dashaSpan('2000-01-01T00:00:00Z', '2000-01-01T00:00:00Z')).toEqual({
      years: 0,
      months: 0,
      days: 0,
    });
  });
});
