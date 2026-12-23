import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { StackedTables } from './StackedTables';

describe('StackedTables', () => {
  it('names each cell after its column and keeps the table roles', () => {
    renderWithProviders(
      <StackedTables>
        <table>
          <thead>
            <tr>
              <th scope="col">Cusp</th>
              <th scope="col">Sign</th>
              <th scope="col">Star lord</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">1</th>
              <td>Aries</td>
              <td>Ketu</td>
            </tr>
          </tbody>
        </table>
      </StackedTables>,
    );
    expect(screen.getByRole('cell', { name: 'Aries' })).toHaveAttribute('data-label', 'Sign');
    expect(screen.getByRole('cell', { name: 'Ketu' })).toHaveAttribute('data-label', 'Star lord');
    expect(screen.getByRole('rowheader', { name: '1' })).not.toHaveAttribute('data-label');
    expect(screen.getByRole('table')).toBeInTheDocument();
  });
});
