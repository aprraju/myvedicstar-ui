import type { KundaliKp } from '@myvedicstar/contracts';
import { kundaliKpSchema } from '@myvedicstar/contracts';
import { dms, inSign } from '@myvedicstar/kundali-model/kp-format';
import { act, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { KpSection } from './KpSection';

const planets = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const;
const lords = { signLord: 'mars', starLord: 'ketu', subLord: 'venus', subSubLord: 'sun' } as const;

// Synthetic payload (not a real chart): enough to exercise every table and the chart drawing.
const computed: KundaliKp = kundaliKpSchema.parse({
  availability: 'computed',
  ayanamsa: 'Krishnamurti',
  ayanamsaDegrees: 24.137,
  houseSystem: 'Placidus',
  nodeConvention: 'MeanNode',
  planets: planets.map((planet, index) => ({
    planet,
    longitude: 1.5 + index * 37,
    sign: 'Aries',
    nakshatra: 'Ashwini',
    pada: 1,
    retrograde: planet === 'rahu',
    house: (index % 12) + 1,
    ...lords,
  })),
  cusps: Array.from({ length: 12 }, (_, index) => ({
    longitude: index * 30 + 0.75,
    sign: 'Aries',
    nakshatra: 'Ashwini',
    pada: 1,
    house: index + 1,
    ...lords,
  })),
  houseSignificators: Array.from({ length: 12 }, (_, index) => ({
    house: index + 1,
    levels: [[], ['sun'], ['moon', 'saturn'], ['mars']],
  })),
  planetSignificators: planets.map((planet) => ({ planet, starLord: 'ketu', levels: [[7], [1], [], [5]] })),
});

const originalWidth = window.innerWidth;
const setWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
};

describe('KP section', () => {
  afterEach(() => setWidth(originalWidth));

  it('lists every planet and cusp with four lords, without a conventions line', () => {
    renderWithProviders(<KpSection section={computed} />);

    expect(screen.queryByTestId('kp-conventions')).not.toBeInTheDocument();

    const planetsTable = screen.getByTestId('kp-planets');
    expect(within(planetsTable).getAllByRole('rowheader')).toHaveLength(9);
    const sun = within(planetsTable).getByRole('rowheader', { name: 'Sun' }).closest('tr') as HTMLElement;
    expect(sun).toHaveTextContent('1°30′00″');
    expect(sun).toHaveTextContent('Venus');

    expect(within(screen.getByTestId('kp-cusps')).getAllByRole('rowheader')).toHaveLength(12);
    expect(within(screen.getByTestId('kp-house-significators')).getAllByRole('rowheader')).toHaveLength(12);
    expect(within(screen.getByTestId('kp-planet-significators')).getAllByRole('rowheader')).toHaveLength(9);
  });

  it('draws twelve bhavas with each planet in its own house', () => {
    renderWithProviders(<KpSection section={computed} />);
    const chart = screen.getByTestId('kp-cusp-chart');
    expect(chart.querySelectorAll('g[data-house]')).toHaveLength(12);
    expect(chart.querySelector('g[data-house="1"]')).toHaveTextContent('Su');
    expect(chart.querySelector('g[data-house="8"]')).toHaveTextContent('Ra℞');
  });

  it('renders no table when the chart is withheld', () => {
    renderWithProviders(
      <KpSection
        section={{
          availability: 'unsupported',
          reason: 'birth-time-unknown',
          ayanamsa: 'Krishnamurti',
          houseSystem: 'Placidus',
          nodeConvention: 'MeanNode',
        }}
      />,
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByTestId('kp-cusp-chart')).not.toBeInTheDocument();
  });

  it('keeps the retrograde column on wider screens', () => {
    renderWithProviders(<KpSection section={computed} />);
    const planetsTable = screen.getByTestId('kp-planets');
    expect(within(planetsTable).getByRole('columnheader', { name: 'R' })).toBeInTheDocument();
    expect(within(planetsTable).getByRole('columnheader', { name: 'Sign lord' })).toBeInTheDocument();
    expect(within(planetsTable).queryByTestId('kp-retrograde')).not.toBeInTheDocument();
  });

  it('on a phone marks only retrograde planets beside their name, with short lord headers', async () => {
    setWidth(390);
    const { container } = renderWithProviders(<KpSection section={computed} />);
    const planetsTable = screen.getByTestId('kp-planets');
    expect(within(planetsTable).queryByRole('columnheader', { name: 'R' })).not.toBeInTheDocument();
    expect(
      within(planetsTable)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Planet', 'Degree', 'House', 'Sign', 'Star', 'Sub', 'SS']);
    const marks = within(planetsTable).getAllByTestId('kp-retrograde');
    expect(marks).toHaveLength(1);
    expect(marks[0]?.closest('th')).toHaveTextContent('RahuR');
    const sun = within(planetsTable).getByRole('rowheader', { name: 'Sun' }).closest('tr') as HTMLElement;
    expect(sun).toHaveTextContent('Ari 1°30′00″');
    for (const cell of within(planetsTable).getAllByRole('cell')) expect(cell.textContent).not.toBe('');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('has no axe violations', async () => {
    const { container } = renderWithProviders(<KpSection section={computed} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('KP formatting', () => {
  it('truncates to whole arcseconds so a value never rounds into the next sub', () => {
    expect(dms(0.7777777)).toBe('0°46′39″');
    expect(dms(359.99999)).toBe('359°59′59″');
    expect(inSign(45.5)).toBe('15°30′');
  });
});
