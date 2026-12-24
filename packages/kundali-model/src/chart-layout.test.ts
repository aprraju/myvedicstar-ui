import { chartStyleValues } from '@myvedicstar/contracts';
import { chartComputed, chartWithLagna } from '@myvedicstar/testing/kundali/charts';
import { describe, expect, it } from 'vitest';

import { cellsWithHouses, housesFromLagna, layoutFor } from './chart-layout';

describe('KUN-07 chart geometry', () => {
  it('gives every style twelve cells covering houses 1..12 exactly once', () => {
    for (const style of chartStyleValues) {
      const cells = layoutFor(style);
      expect(cells, style).toHaveLength(12);
      expect(new Set(cells.map((cell) => cell.house)).size, style).toBe(12);
      expect(
        cells.map((cell) => cell.house).sort((a, b) => a - b),
        style,
      ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    }
  });

  it('produces polygons and anchors inside the viewBox for every style', () => {
    for (const style of chartStyleValues) {
      for (const cell of layoutFor(style)) {
        expect(cell.x, `${style} x`).toBeGreaterThanOrEqual(0);
        expect(cell.x, `${style} x`).toBeLessThanOrEqual(100);
        expect(cell.y, `${style} y`).toBeGreaterThanOrEqual(0);
        expect(cell.y, `${style} y`).toBeLessThanOrEqual(100);
        for (const point of cell.points.split(' ')) {
          for (const value of point.split(',').map(Number)) {
            expect(Number.isFinite(value), `${style} point`).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(100);
          }
        }
      }
    }
  });

  it('shows identical house facts in all three styles', () => {
    // The core guarantee: a style change is geometry only. Same houses, same signs, same planets - only their place on
    // the paper differs (North fixes bhavas, South and East fix signs), so the facts are compared by sign.
    for (const chart of [chartComputed, chartWithLagna]) {
      const perStyle = chartStyleValues.map((style) =>
        cellsWithHouses(style, chart.houses, chart.ascendantSign)
          .map(({ house, bhava, isLagna }) => ({ house, bhava, isLagna }))
          .sort((a, b) => a.house.sign.localeCompare(b.house.sign)),
      );
      expect(perStyle[0]).toEqual(perStyle[1]);
      expect(perStyle[1]).toEqual(perStyle[2]);
    }
  });

  it('gives every style polygons that do not overlap (shoelace areas sum to the drawn area)', () => {
    const area = (points: string) => {
      const pts = points.split(' ').map((p) => p.split(',').map(Number) as [number, number]);
      let twice = 0;
      pts.forEach(([x1, y1], i) => {
        const [x2, y2] = pts[(i + 1) % pts.length]!;
        twice += x1 * y2 - x2 * y1;
      });
      return Math.abs(twice) / 2;
    };
    const total = (style: (typeof chartStyleValues)[number]) =>
      layoutFor(style).reduce((sum, cell) => sum + area(cell.points), 0);
    // North tiles the whole square; South leaves the 2x2 centre empty; East leaves the centre ninth empty.
    expect(total('north-indian')).toBeCloseTo(10000, 0);
    expect(total('south-indian')).toBeCloseTo(10000 - 2500, 0);
    expect(total('east-indian')).toBeCloseTo(10000 - (100 / 3) ** 2, 0);
  });

  it('puts the Lagna in the top centre house in North Indian and numbers houses anticlockwise from it', () => {
    const cells = cellsWithHouses('north-indian', chartWithLagna.houses, chartWithLagna.ascendantSign);
    const first = cells.find(({ cell }) => cell.house === 1)!;
    expect(first.house.sign).toBe('Leo');
    expect(first.isLagna).toBe(true);
    expect(first.cell.x).toBe(50);
    expect(first.cell.y).toBeLessThan(50);
    // The 4th bhava from a Leo Lagna is Scorpio, holding the Moon; it is the left diamond.
    const fourth = cells.find(({ cell }) => cell.house === 4)!;
    expect(fourth.house.sign).toBe('Scorpio');
    expect(fourth.bhava).toBe(4);
    expect(fourth.cell.x).toBeLessThan(50);
  });

  it('keeps signs fixed in South Indian (Pisces top-left, Aries next) and marks the Lagna where it falls', () => {
    const cells = cellsWithHouses('south-indian', chartWithLagna.houses, chartWithLagna.ascendantSign);
    const at = (sign: string) => cells.find(({ house }) => house.sign === sign)!;
    expect(at('Pisces').cell.x).toBeLessThan(25);
    expect(at('Pisces').cell.y).toBeLessThan(25);
    expect(at('Aries').cell.y).toBeLessThan(25);
    expect(at('Aries').cell.x).toBeGreaterThan(25);
    expect(at('Leo').isLagna).toBe(true);
    expect(at('Leo').bhava).toBe(1);
    expect(at('Aries').bhava).toBe(9);
    expect(cells.filter(({ isLagna }) => isLagna)).toHaveLength(1);
  });

  it('keeps signs fixed in East Indian (Aries top centre, anticlockwise) and marks the Lagna', () => {
    const cells = cellsWithHouses('east-indian', chartWithLagna.houses, chartWithLagna.ascendantSign);
    const at = (sign: string) => cells.find(({ house }) => house.sign === sign)!;
    expect(at('Aries').cell.x).toBe(50);
    expect(at('Aries').cell.y).toBeLessThan(34);
    expect(at('Cancer').cell.x).toBeLessThan(34); // left middle
    expect(at('Libra').cell.y).toBeGreaterThan(66); // bottom middle
    expect(at('Capricorn').cell.x).toBeGreaterThan(66); // right middle
    expect(at('Leo').isLagna).toBe(true);
  });

  it('draws no Lagna and numbers no bhavas when the payload carries none', () => {
    for (const style of chartStyleValues) {
      const cells = cellsWithHouses(style, chartWithLagna.houses);
      expect(cells.some(({ isLagna }) => isLagna)).toBe(false);
      expect(cells.every(({ bhava }) => bhava === null)).toBe(true);
    }
    // A Lagna naming no published house is ignored rather than guessed.
    expect(
      cellsWithHouses('south-indian', chartWithLagna.houses, 'Nowhere').some(({ isLagna }) => isLagna),
    ).toBe(false);
  });

  it('lists the houses from the Lagna for the text equivalent', () => {
    const rows = housesFromLagna(chartWithLagna.houses, 'Leo');
    expect(rows.map(({ house }) => house.sign).slice(0, 3)).toEqual(['Leo', 'Virgo', 'Libra']);
    expect(rows.map(({ bhava }) => bhava)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(housesFromLagna(chartWithLagna.houses)[0]!.house.sign).toBe('Aries');
  });

  it('never pairs a cell with a house the payload did not supply', () => {
    // A short payload must not invent houses 10-12.
    const short = chartComputed.houses.slice(0, 8);
    const paired = cellsWithHouses('north-indian', short);
    expect(paired).toHaveLength(8);
    expect(paired.every(({ house }) => house !== undefined)).toBe(true);
  });
});
