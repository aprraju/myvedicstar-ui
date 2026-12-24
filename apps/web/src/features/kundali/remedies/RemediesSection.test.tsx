import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { axeViolations } from '../../../test/axe';
import { renderWithProviders } from '../../../test/render';
import { RemediesSection } from './RemediesSection';

it('shows only that AI-based analysis is coming soon', async () => {
  const { container } = renderWithProviders(<RemediesSection />);
  expect(screen.getByRole('region', { name: 'Remedies' })).toHaveTextContent(
    /^RemediesAI-based analysis is coming soon\.$/,
  );
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(await axeViolations(container)).toEqual([]);
});
