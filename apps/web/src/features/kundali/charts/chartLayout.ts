import type { ChartHouse, ChartStyle } from '@myvedicstar/contracts';

/**
 * Geometry for the three Indian chart styles.
 *
 * All three are pure functions of the SAME `houses` array, which is what guarantees a style change cannot alter a
 * fact: there is no per-style data, only per-style coordinates. That is also why switching style needs no engine call
 * and no refetch - it is a re-render of the same numbers.
 *
 * The payload's houses are signs in zodiac order from Aries. The styles differ in what is fixed on the paper:
 * - North Indian fixes the BHAVAS: house 1 (the Lagna) is always the top centre diamond, houses run anticlockwise, and
 *   the signs rotate through them. Without a Lagna the chart starts from Aries and numbers no bhavas.
 * - South Indian fixes the SIGNS: Pisces top-left, then Aries..Aquarius clockwise; the Lagna is marked where it falls.
 * - East Indian fixes the SIGNS too: Aries top centre, then anticlockwise with each corner split diagonally into two
 *   signs; the Lagna is marked where it falls.
 */

/** One drawable region of a chart style. */
export interface ChartCell {
  /**
   * The fixed slot this cell represents, 1..12. North Indian: the bhava (1 = top centre). South and East Indian: the
   * sign (1 = Aries), because those styles fix signs to the paper.
   */
  house: number;
  /** SVG polygon points, already in the 0..100 viewBox space. */
  points: string;
  /** Where the sign/planet text is centred. */
  x: number;
  y: number;
}

const SIZE = 100;
const M = SIZE / 2;
const Q = SIZE / 4;

function centroid(points: [number, number][]): { x: number; y: number } {
  const x = points.reduce((sum, [px]) => sum + px, 0) / points.length;
  const y = points.reduce((sum, [, py]) => sum + py, 0) / points.length;
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
}

function polygon(house: number, points: [number, number][], anchor?: { x: number; y: number }): ChartCell {
  const { x, y } = anchor ?? centroid(points);
  return { house, points: points.map(([px, py]) => `${px},${py}`).join(' '), x, y };
}

/**
 * North Indian: a square, both diagonals, and the diamond joining the side midpoints. The four inner diamonds are the
 * kendras (1, 4, 7, 10); the eight triangles are the rest. House 1 is the top diamond and houses run anticlockwise.
 */
function northIndianCells(): ChartCell[] {
  const S = SIZE;
  const diamond = (house: number, pts: [number, number][]) => polygon(house, pts, centroid(pts));
  return [
    diamond(1, [
      [M, 0],
      [S - Q, Q],
      [M, M],
      [Q, Q],
    ]),
    polygon(2, [
      [0, 0],
      [M, 0],
      [Q, Q],
    ]),
    polygon(3, [
      [0, 0],
      [Q, Q],
      [0, M],
    ]),
    diamond(4, [
      [0, M],
      [Q, Q],
      [M, M],
      [Q, S - Q],
    ]),
    polygon(5, [
      [0, M],
      [Q, S - Q],
      [0, S],
    ]),
    polygon(6, [
      [0, S],
      [Q, S - Q],
      [M, S],
    ]),
    diamond(7, [
      [M, S],
      [Q, S - Q],
      [M, M],
      [S - Q, S - Q],
    ]),
    polygon(8, [
      [M, S],
      [S - Q, S - Q],
      [S, S],
    ]),
    polygon(9, [
      [S, S],
      [S - Q, S - Q],
      [S, M],
    ]),
    diamond(10, [
      [S, M],
      [S - Q, S - Q],
      [M, M],
      [S - Q, Q],
    ]),
    polygon(11, [
      [S, M],
      [S - Q, Q],
      [S, 0],
    ]),
    polygon(12, [
      [S, 0],
      [S - Q, Q],
      [M, 0],
    ]),
  ];
}

/** South Indian: a fixed 4x4 ring of twelve squares. Pisces top-left, then the signs run clockwise from Aries. */
function southIndianCells(): ChartCell[] {
  const s = SIZE / 4;
  // Clockwise from the top-left cell, which holds Pisces.
  const ring: [number, number][] = [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [3, 1],
    [3, 2],
    [3, 3],
    [2, 3],
    [1, 3],
    [0, 3],
    [0, 2],
    [0, 1],
  ];
  return ring.map(([col, row], position) =>
    polygon(((position + 11) % 12) + 1, [
      [col * s, row * s],
      [(col + 1) * s, row * s],
      [(col + 1) * s, (row + 1) * s],
      [col * s, (row + 1) * s],
    ]),
  );
}

/**
 * East Indian: a 3x3 grid with an empty centre. Aries is the top centre square; the signs run anticlockwise, the four
 * side squares hold the cardinal signs and each corner square is cut by its diagonal (outer corner to inner corner)
 * into the two signs on either side.
 */
function eastIndianCells(): ChartCell[] {
  const t = Math.round((SIZE / 3) * 100) / 100;
  const u = SIZE - t;
  const S = SIZE;
  const square = (sign: number, col: number, row: number): ChartCell =>
    polygon(sign, [
      [col === 0 ? 0 : col === 1 ? t : u, row === 0 ? 0 : row === 1 ? t : u],
      [col === 0 ? t : col === 1 ? u : S, row === 0 ? 0 : row === 1 ? t : u],
      [col === 0 ? t : col === 1 ? u : S, row === 0 ? t : row === 1 ? u : S],
      [col === 0 ? 0 : col === 1 ? t : u, row === 0 ? t : row === 1 ? u : S],
    ]);
  return [
    square(1, 1, 0), // Aries
    polygon(2, [
      [0, 0],
      [t, 0],
      [t, t],
    ]), // Taurus: top-left, upper triangle
    polygon(3, [
      [0, 0],
      [t, t],
      [0, t],
    ]), // Gemini: top-left, lower triangle
    square(4, 0, 1), // Cancer
    polygon(5, [
      [0, u],
      [t, u],
      [0, S],
    ]), // Leo: bottom-left, upper triangle
    polygon(6, [
      [t, u],
      [t, S],
      [0, S],
    ]), // Virgo: bottom-left, lower triangle
    square(7, 1, 2), // Libra
    polygon(8, [
      [u, u],
      [u, S],
      [S, S],
    ]), // Scorpio: bottom-right, lower triangle
    polygon(9, [
      [u, u],
      [S, u],
      [S, S],
    ]), // Sagittarius: bottom-right, upper triangle
    square(10, 2, 1), // Capricorn
    polygon(11, [
      [u, t],
      [S, t],
      [S, 0],
    ]), // Aquarius: top-right, lower triangle
    polygon(12, [
      [u, 0],
      [S, 0],
      [u, t],
    ]), // Pisces: top-right, upper triangle
  ];
}

/** The cells for a style. */
export function layoutFor(style: ChartStyle): ChartCell[] {
  if (style === 'south-indian') return southIndianCells();
  if (style === 'east-indian') return eastIndianCells();
  return northIndianCells();
}

/** The index (0 = Aries) of the Lagna's sign in `houses`, or null when the payload carries no usable Lagna. */
export function lagnaIndex(houses: readonly ChartHouse[], ascendantSign: string | undefined): number | null {
  if (!ascendantSign) return null;
  const index = houses.findIndex((house) => house.sign === ascendantSign);
  return index >= 0 ? index : null;
}

/** The bhava (1..12) of the sign at `signIndex`, counted from the Lagna; null when there is no Lagna. */
export function bhavaOf(signIndex: number, lagna: number | null): number | null {
  return lagna === null ? null : ((signIndex - lagna + 12) % 12) + 1;
}

export interface PlacedCell {
  cell: ChartCell;
  house: ChartHouse;
  /** The bhava this sign is, counted from the Lagna; null when the payload has no Lagna. */
  bhava: number | null;
  isLagna: boolean;
}

/**
 * Pairs each cell with its sign's data, so a cell never renders a house the payload did not supply. North Indian
 * rotates the signs so the Lagna sits in house 1; South and East Indian keep signs in place and mark the Lagna.
 */
export function cellsWithHouses(
  style: ChartStyle,
  houses: readonly ChartHouse[],
  ascendantSign?: string,
): PlacedCell[] {
  const lagna = lagnaIndex(houses, ascendantSign);
  return layoutFor(style).flatMap((cell) => {
    const signIndex = style === 'north-indian' ? ((lagna ?? 0) + cell.house - 1) % 12 : cell.house - 1;
    const house = houses[signIndex];
    if (!house) return [];
    return [
      { cell, house, bhava: bhavaOf(signIndex, lagna), isLagna: lagna !== null && signIndex === lagna },
    ];
  });
}

/** The houses in reading order: from the Lagna when there is one (bhava 1 first), else in zodiac order. */
export function housesFromLagna(
  houses: readonly ChartHouse[],
  ascendantSign?: string,
): { house: ChartHouse; bhava: number | null; number: number }[] {
  const lagna = lagnaIndex(houses, ascendantSign);
  const start = lagna ?? 0;
  return houses.flatMap((_, offset) => {
    const signIndex = (start + offset) % houses.length;
    const house = houses[signIndex];
    return house ? [{ house, bhava: bhavaOf(signIndex, lagna), number: offset + 1 }] : [];
  });
}
