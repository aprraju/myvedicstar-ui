import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { StackedTables } from './StackedTables';

describe('StackedTables', () => {
  it('names each cell of a narrow table after its column and keeps the table roles', () => {
    renderWithProviders(
      <StackedTables>
        <table>
          <thead>
            <tr>
              <th scope="col">Cusp</th>
              <th scope="col">Sign</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">1</th>
              <td>Aries</td>
            </tr>
          </tbody>
        </table>
      </StackedTables>,
    );
    expect(screen.getByRole('cell', { name: 'Aries' })).toHaveAttribute('data-label', 'Sign');
    expect(screen.getByRole('rowheader', { name: '1' })).not.toHaveAttribute('data-label');
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('keeps wide grids as grids and stacks only label/value tables', () => {
    renderWithProviders(
      <StackedTables>
        <table data-testid="grid">
          <caption>Sign of each planet in every divisional chart</caption>
          <thead>
            <tr>
              <th scope="col">Planet</th>
              <th scope="col">D1</th>
              <th scope="col">D9</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Sun</th>
              <td>Ari</td>
              <td>Leo</td>
            </tr>
          </tbody>
        </table>
        <table data-testid="pairs">
          <tbody>
            <tr>
              <th scope="row">Tithi</th>
              <td>Shukla Panchami</td>
            </tr>
          </tbody>
        </table>
      </StackedTables>,
    );
    const grid = screen.getByTestId('grid');
    expect(grid).toHaveAttribute('data-phone-table', 'grid');
    expect(screen.getByRole('cell', { name: 'Ari' })).not.toHaveAttribute('data-label');
    expect(screen.getByTestId('pairs')).toHaveAttribute('data-phone-table', 'stack');
  });
});
