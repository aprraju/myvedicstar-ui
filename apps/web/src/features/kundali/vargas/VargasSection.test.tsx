import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { vargasComputed } from './fixtures';
import { chandraChart } from './LagnaChandraCharts';
import { VargasSection } from './VargasSection';

describe('Shodashvarga page', () => {
  it('tabulates the Lagna and every planet in all sixteen vargas, read from the charts', () => {
    renderWithProviders(<VargasSection section={vargasComputed} />);

    const table = screen.getByTestId('shodashvarga-table');
    // Planet column plus sixteen vargas.
    expect(within(table).getAllByRole('columnheader')).toHaveLength(17);
    const sun = within(table).getByRole('rowheader', { name: 'Sun' }).closest('tr') as HTMLElement;
    const cells = within(sun).getAllByRole('cell');
    expect(cells).toHaveLength(16);
    expect(cells[0]).toHaveTextContent('Ari');
    expect(cells[5]).toHaveTextContent('Leo'); // D9 is the sixth varga
  });

  it('keeps the D60 flag visible and withholds its Lagna', () => {
    renderWithProviders(<VargasSection section={vargasComputed} />);

    const table = screen.getByTestId('shodashvarga-table');
    expect(within(table).getByRole('columnheader', { name: 'D60 *' })).toBeInTheDocument();
    const lagna = within(table).getByRole('rowheader', { name: 'Lagna' }).closest('tr') as HTMLElement;
    expect(within(lagna).getAllByRole('cell')[15]).toHaveTextContent('—');
    expect(screen.getByText(/Provisional: the divisions are finer/)).toBeInTheDocument();
    expect(within(screen.getByTestId('varga-D60')).getByTestId('chart-provisional')).toBeInTheDocument();
  });

  it('labels each chart with its life area', () => {
    renderWithProviders(<VargasSection section={vargasComputed} />);
    const navamsa = screen.getByTestId('varga-D9');
    expect(within(navamsa).getByRole('heading', { name: 'D9 Navamsa' })).toBeInTheDocument();
    expect(within(navamsa).getByText('Spouse and dharma')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(16);
  });

  it('has no axe violations', async () => {
    const { container } = renderWithProviders(<VargasSection section={vargasComputed} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('Chandra chart', () => {
  it('is the Rasi chart counted from the Moon', () => {
    const rasi = vargasComputed.vargas[0];
    expect(rasi && chandraChart(rasi)?.ascendantSign).toBe('Cancer');
    expect(rasi && chandraChart(rasi)?.houses).toBe(rasi?.houses);
  });
});
