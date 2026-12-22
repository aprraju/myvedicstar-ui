import { kundaliJaiminiSchema, kundaliUpagrahasSchema } from '@myvedicstar/contracts';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { JaiminiSection, UpagrahasSection } from './JaiminiSections';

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
const chart = (first: string, planet: string) => ({
  houses: signs.map((sign, index) => ({
    sign,
    placements: index === 0 ? [{ planet, sign, degree: 10 }] : [],
  })),
  ascendantSign: first,
});
const karakaIds = [
  'atmakaraka',
  'amatyakaraka',
  'bhratrikaraka',
  'matrikaraka',
  'putrakaraka',
  'gnatikaraka',
  'darakaraka',
];
const planets = ['mars', 'mercury', 'moon', 'sun', 'jupiter', 'saturn', 'venus'];

// Synthetic payloads (not a real chart).
const jaimini = kundaliJaiminiSchema.parse({
  availability: 'computed',
  karakaScheme: 'seven-karaka',
  padaRules: 'BPHS 29',
  karakas: karakaIds.map((karaka, index) => ({
    karaka,
    planet: planets[index],
    degreesInSign: 29 - index * 3,
  })),
  karakamsaSign: 'Sagittarius',
  karakamsaChart: chart('Sagittarius', 'Sun'),
  swamsaChart: chart('Sagittarius', 'Mars'),
  arudhaPadas: signs.map((sign, index) => ({
    pada: `A${index + 1}`,
    house: index + 1,
    sign,
    lord: 'mars',
    exception: index === 0,
  })),
  arudhaChart: chart('Aries', 'A1'),
});

const point = (name: string, basis: 'sun' | 'time') => ({
  name,
  basis,
  longitude: 143.5,
  sign: 'Leo',
  degree: 23.5,
  nakshatra: 'Purva Phalguni',
  pada: 3,
});
const upagrahas = kundaliUpagrahasSchema.parse({
  availability: 'computed',
  rules: 'BPHS 3',
  upagrahas: ['dhuma', 'vyatipata', 'parivesha', 'indrachapa', 'upaketu'].map((n) => point(n, 'sun')),
  timeBasedReason: 'no-sunrise-or-sunset',
  chart: chart('Aries', 'Dhuma'),
});

describe('Jaimini section', () => {
  it('names the Atmakaraka, lists twelve padas with the Upapada, and draws the three charts', async () => {
    const { container } = renderWithProviders(<JaiminiSection section={jaimini} />);

    expect(screen.getByTestId('jaimini-conventions')).toHaveTextContent('Atmakaraka Mars');

    const padas = screen.getByTestId('jaimini-padas');
    expect(within(padas).getAllByRole('rowheader')).toHaveLength(12);
    expect(within(padas).getByRole('rowheader', { name: 'A12 (Upapada)' })).toBeInTheDocument();
    expect(within(padas).getByRole('rowheader', { name: 'A1' }).closest('tr')).toHaveTextContent('Moved');

    expect(screen.getByRole('heading', { name: /Karakamsa chart/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Swamsa chart/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Arudha chart/ })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('still reads the Atmakaraka from an older payload that lists every karaka', () => {
    const { atmakaraka: _atmakaraka, ...rest } = jaimini;
    const older = kundaliJaiminiSchema.parse({
      ...rest,
      karakaScheme: 'seven-karaka',
      karakas: karakaIds.map((karaka, index) => ({
        karaka,
        planet: planets[index],
        degreesInSign: 29 - index * 3,
      })),
    });
    renderWithProviders(<JaiminiSection section={older} />);
    expect(screen.getByTestId('jaimini-conventions')).toHaveTextContent('Atmakaraka Mars');
  });

  it('explains a withheld section instead of drawing anything', () => {
    renderWithProviders(
      <JaiminiSection
        section={kundaliJaiminiSchema.parse({
          availability: 'unsupported',
          reason: 'birth-time-unknown',
          karakaScheme: 'seven-karaka',
          padaRules: 'BPHS 29',
        })}
      />,
    );
    expect(screen.queryByTestId('jaimini-padas')).not.toBeInTheDocument();
  });
});

describe('Upagrahas section', () => {
  it('lists the points with nakshatra and pada and says why Gulika and Mandi are missing', async () => {
    const { container } = renderWithProviders(<UpagrahasSection section={upagrahas} />);

    const table = screen.getByTestId('upagrahas-table');
    expect(within(table).getAllByRole('rowheader')).toHaveLength(5);
    expect(within(table).getByRole('rowheader', { name: 'Dhuma' }).closest('tr')).toHaveTextContent(
      'Purva Phalguni (pada 3)',
    );
    expect(screen.getByTestId('upagrahas-time-withheld')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Rashi chart with upagrahas' })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
