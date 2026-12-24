import { varshaphalState } from '@myvedicstar/contracts';
import { varshaphalComputed } from '@myvedicstar/testing/kundali/varshaphal';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { VarshaphalSection } from './VarshaphalSection';

function withValues(values: { path: string; value: string }[]) {
  if (varshaphalComputed.availability !== 'computed') throw new Error('fixture must be computed');
  return varshaphalState({
    ...varshaphalComputed,
    chart: { ...varshaphalComputed.chart, annualYear: 2026, values },
  });
}

describe('Varshaphal — display formatting', () => {
  it('prints the Varsha year as a year, with no thousands separator', () => {
    renderWithProviders(<VarshaphalSection title="Annual chart" state={withValues([])} />);

    expect(screen.getByText(/Varsha year 2026:/)).toBeInTheDocument();
    expect(screen.queryByText(/2,026/)).not.toBeInTheDocument();
  });

  it('names a known ayanamsa code with its label and keeps the engine value beside it', () => {
    renderWithProviders(
      <VarshaphalSection
        title="Annual chart"
        state={withValues([{ path: 'varshaphal/ayanamsa', value: 'lahiri 24.2284°' }])}
      />,
    );

    const row = screen.getByRole('row', { name: /Ayanamsa/ });
    expect(row).toHaveTextContent('Lahiri 24.2284°');
    expect(row).not.toHaveTextContent('lahiri');
  });

  it('leaves an unknown ayanamsa code, and every other path, exactly as the engine sent it', () => {
    renderWithProviders(
      <VarshaphalSection
        title="Annual chart"
        state={withValues([
          { path: 'varshaphal/ayanamsa', value: 'fagan-bradley 24.7°' },
          { path: 'varshaphal/annual/sun', value: "lahiri 4°02'" },
        ])}
      />,
    );

    expect(screen.getByText('fagan-bradley 24.7°')).toBeInTheDocument();
    expect(screen.getByText("lahiri 4°02'")).toBeInTheDocument();
  });
});
