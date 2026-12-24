import { kundaliAshtakavargaSchema } from '@myvedicstar/contracts';
import { ashtakavargaComputed, ashtakavargaWithPrastara } from '@myvedicstar/testing/kundali/ashtakavarga';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { AshtakavargaSection } from './AshtakavargaSection';

describe('Sarvashtakavarga chart', () => {
  it('badges every sign with its sarva total, weak exactly where the server says so', () => {
    const { container } = renderWithProviders(<AshtakavargaSection ashtakavarga={ashtakavargaComputed} />);

    const aries = container.querySelector('[data-sign="aries"]');
    expect(aries).toHaveAttribute('data-state', 'weak');
    expect(aries).toHaveTextContent('18');
    // Gemini has exactly 28 and is not in weakSigns: strong.
    expect(container.querySelector('[data-sign="gemini"]')).toHaveAttribute('data-state', 'strong');
    expect(container.querySelectorAll('[data-sign][data-state]')).toHaveLength(12);
  });

  it('draws neutral badges when the rule set states no threshold', () => {
    const { weakSigns: _omitted, ...noThreshold } = ashtakavargaComputed;
    const { container } = renderWithProviders(<AshtakavargaSection ashtakavarga={noThreshold} />);
    expect(container.querySelectorAll('[data-state="neutral"]')).toHaveLength(12);
  });
});

describe('Prastharashtakavarga', () => {
  it('is a valid payload and renders one collapsible matrix per planet with the bhinna row', () => {
    expect(kundaliAshtakavargaSchema.safeParse(ashtakavargaWithPrastara).success).toBe(true);
    renderWithProviders(<AshtakavargaSection ashtakavarga={ashtakavargaWithPrastara} />);

    const sun = screen.getByTestId('prastara-sun');
    expect(within(sun).getByText('Sun: 60 bindus')).toBeInTheDocument();
    const table = within(sun).getByRole('table');
    expect(within(table).getAllByRole('rowheader')).toHaveLength(9);
    const bhinna = within(table)
      .getByRole('rowheader', { name: 'Bindus (Bhinna)' })
      .closest('tr') as HTMLElement;
    expect(within(bhinna).getAllByRole('cell')[5]).toHaveTextContent('8');
  });

  it('is absent when the payload carries none', () => {
    renderWithProviders(<AshtakavargaSection ashtakavarga={ashtakavargaComputed} />);
    expect(screen.queryByText('Prastharashtakavarga')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderWithProviders(
      <AshtakavargaSection ashtakavarga={ashtakavargaWithPrastara} />,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
