import type { KundaliKp } from '@myvedicstar/contracts';
import { kundaliKpSchema } from '@myvedicstar/contracts';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { dms, inSign } from './format';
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

describe('KP section', () => {
  it('states its conventions and lists every planet and cusp with four lords', () => {
    renderWithProviders(<KpSection section={computed} />);

    expect(screen.getByTestId('kp-conventions')).toHaveTextContent('Krishnamurti');
    expect(screen.getByTestId('kp-conventions')).toHaveTextContent('Placidus');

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
