import { fixtures } from '@myvedicstar/testing';
import { describe, expect, it } from 'vitest';

import { groupFestivalsByMonth, indexFestivalsByDate } from './festivals';

describe('festival view models', () => {
  it('groups consecutive festivals under localized months without losing any', () => {
    const { festivals } = fixtures.festivals;
    const months = groupFestivalsByMonth(festivals, 'en-US');
    expect(months[0]).toMatchObject({ key: '2026-10', title: 'October 2026' });
    expect(months.flatMap((month) => month.items)).toEqual(festivals);
  });

  it('knows which dates the data covers', () => {
    const index = indexFestivalsByDate(fixtures.festivals);
    expect(index.festivalsOn('2026-10-06').map((f) => f.name)).toEqual(['Ekadashi']);
    expect(index.covers('2026-10-02')).toBe(true);
    expect(index.covers('2025-10-02')).toBe(false);
    expect(indexFestivalsByDate(undefined).covers('2026-10-02')).toBe(false);
  });
});
