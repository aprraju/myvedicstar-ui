import type { KundaliBhavas } from '@myvedicstar/contracts';
import { kundaliBhavasSchema } from '@myvedicstar/contracts';
import { chalitChart } from '@myvedicstar/kundali-model/chalit-chart';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { BhavasSection } from './BhavasSection';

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
const sign = (index: number) => signs[((index % 12) + 12) % 12] ?? 'Aries';

/** Synthetic chart: Lagna Taurus 10°, Sun at Taurus 27° (Chalit bhava 2), Venus at Taurus 2° (bhava 1). */
const computed: KundaliBhavas = {
  availability: 'computed',
  houseSystem: 'equal-from-lagna',
  rulesVersion: 'bhava-chalit-equal-lagna-1',
  bhavas: Array.from({ length: 12 }, (_, index) => ({
    number: index + 1,
    startLongitude: (40 + index * 30 - 15 + 360) % 360,
    startSign: sign(Math.floor(((40 + index * 30 - 15 + 360) % 360) / 30)),
    midLongitude: (40 + index * 30) % 360,
    midSign: sign(1 + index),
    endLongitude: (55 + index * 30) % 360,
    endSign: sign(Math.floor(((55 + index * 30) % 360) / 30)),
    planets: index === 0 ? ['Venus'] : index === 1 ? ['Sun'] : [],
  })),
  aspects: {
    rulesVersion: 'drishti-sphuta-3',
    rows: [{ planet: 'Saturn', nature: 'malefic', virupas: [60, 0, 15, 30, 45, 52.4, 0, 0, 0, 0, 0, 0] }],
    unsupported: [
      { planet: 'Rahu', reason: 'rule-not-implemented' },
      { planet: 'Ketu', reason: 'rule-not-implemented' },
    ],
    rejected: [],
  },
};

/** The production failure: one aspect row above the 60-virupa ceiling (drishti-bphs-26-sphuta-1). */
const withBadRow = {
  ...computed,
  aspects: {
    rulesVersion: 'drishti-bphs-26-sphuta-1',
    rows: [
      { planet: 'Sun', nature: 'malefic', virupas: [0, 0, 0, 0, 0, 0, 60, 0, 0, 0, 0, 0] },
      { planet: 'Saturn', nature: 'malefic', virupas: [0, 0, 69.23, 0, 0, 0, 60, 0, 0, 0, 0, 0] },
    ],
    unsupported: [],
  },
};

describe('Bhava Chalit', () => {
  it('is a valid payload', () => {
    expect(kundaliBhavasSchema.safeParse(computed).success).toBe(true);
  });

  it('lists each bhava with its beginning, middle and planets, without rule or house-frame notes', () => {
    renderWithProviders(<BhavasSection section={computed} />);
    expect(screen.queryByText(/Equal bhavas from the Lagna degree/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Rules:/)).not.toBeInTheDocument();
    const table = screen.getByTestId('bhava-table');
    const first = within(table).getByRole('rowheader', { name: '1' }).closest('tr') as HTMLElement;
    const cells = within(first).getAllByRole('cell');
    expect(cells).toHaveLength(3);
    expect(cells[0]).toHaveTextContent('Aries 25°00′');
    expect(cells[1]).toHaveTextContent('Taurus 10°00′');
    expect(cells[2]).toHaveTextContent('Venus');
    // An empty bhava shows a dash, not the word "None".
    const third = within(table).getByRole('rowheader', { name: '3' }).closest('tr') as HTMLElement;
    expect(within(third).getAllByRole('cell')[2]).toHaveTextContent(/^—$/);
    expect(within(table).queryByText('None')).not.toBeInTheDocument();
  });

  it('draws the Chalit chart from the server placement, Lagna in the 1st bhava', () => {
    const chart = chalitChart(computed);
    expect(chart?.ascendantSign).toBe('Taurus');
    expect(chart?.houses[0]?.sign).toBe('Aries');
    expect(chart?.houses.find((house) => house.sign === 'Gemini')?.placements.map((p) => p.planet)).toEqual([
      'Sun',
    ]);
    renderWithProviders(<BhavasSection section={computed} />);
    expect(screen.getByRole('heading', { name: 'Chalit chart' })).toBeInTheDocument();
  });

  it('shows aspect strength on each madhya and names the planets without a rule', () => {
    renderWithProviders(<BhavasSection section={computed} />);
    const aspects = screen.getByTestId('bhava-aspects');
    const saturn = within(aspects).getByRole('rowheader', { name: 'Saturn' }).closest('tr') as HTMLElement;
    expect(within(saturn).getAllByRole('cell')[0]).toHaveTextContent('60');
    expect(within(saturn).getAllByRole('cell')[5]).toHaveTextContent('52');
    expect(screen.getByText(/Not calculated for Rahu, Ketu/)).toBeInTheDocument();
  });

  it('keeps the bhavas when one aspect row fails validation, and drops only that row', () => {
    const parsed = kundaliBhavasSchema.safeParse(withBadRow);
    expect(parsed.success).toBe(true);
    const section = parsed.data as KundaliBhavas;
    expect(section.bhavas).toHaveLength(12);
    expect(section.aspects?.rows.map((row) => row.planet)).toEqual(['Sun']);
    expect(section.aspects?.rejected).toEqual(['Saturn']);

    renderWithProviders(<BhavasSection section={section} />);
    expect(screen.getByTestId('bhava-table')).toBeInTheDocument();
    const aspects = screen.getByTestId('bhava-aspects');
    expect(within(aspects).queryByRole('rowheader', { name: 'Saturn' })).not.toBeInTheDocument();
    expect(screen.getByTestId('bhava-aspects-rejected')).toHaveTextContent(/Not shown for Saturn/);
  });

  it('keeps the bhavas when the whole aspect block is malformed', () => {
    const parsed = kundaliBhavasSchema.safeParse({ ...computed, aspects: { rows: 'nope' } });
    expect(parsed.success).toBe(true);
    const section = parsed.data as KundaliBhavas;
    expect(section.aspects).toBeUndefined();
    expect(section.aspectsRejected).toBe(true);

    renderWithProviders(<BhavasSection section={section} />);
    expect(screen.getByTestId('bhava-table')).toBeInTheDocument();
    expect(screen.getByTestId('bhava-aspects-rejected')).toBeInTheDocument();
  });

  it('still fails the section when the bhavas themselves are invalid', () => {
    expect(kundaliBhavasSchema.safeParse({ ...withBadRow, bhavas: [] }).success).toBe(false);
  });

  it('renders no table when the section is unsupported', () => {
    renderWithProviders(
      <BhavasSection
        section={{
          availability: 'unsupported',
          reason: 'birth-time-unknown',
          houseSystem: 'equal-from-lagna',
        }}
      />,
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderWithProviders(<BhavasSection section={computed} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
