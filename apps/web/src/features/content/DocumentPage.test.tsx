import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '../../test/axe';
import { atInstant } from '../../test/location-fixtures';
import { renderRoute } from '../../test/render';

/** Each page's text comes from its own Markdown file in src/content/pages/. */
describe('content pages', () => {
  it.each([
    ['/about', 'About Us'],
    ['/how-it-works', 'How It Works'],
    ['/privacy', 'Privacy Policy'],
    ['/terms', 'Terms of Use'],
    ['/disclaimer', 'Disclaimer'],
    ['/cookies', 'Cookie Policy'],
    ['/accessibility', 'Accessibility'],
    ['/learn', 'Learn About the Panchang'],
    ['/learn/rahu-kalam', 'What Is Rahu Kalam?'],
    ['/learn/nakshatra', 'What Is a Nakshatra?'],
    ['/learn/ekadashi', 'What Is Ekadashi?'],
    ['/muhurat', 'Find a Good Time (Muhurat)'],
    ['/free-kundali', 'Free Kundali by Date of Birth'],
  ])('%s renders its document', async (url, heading) => {
    const { container } = renderRoute(url);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('shows Rahu Kalam for seven days in the four US time zones', async () => {
    await atInstant('2026-12-30T18:00:00Z');
    renderRoute('/learn/rahu-kalam');
    const table = await screen.findByRole('table', { name: /Rahu Kalam this week/ });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Date',
      'Eastern (New York)',
      'Central (Dallas)',
      'Mountain (Denver)',
      'Pacific (Los Angeles)',
    ]);
    // The week crosses into the next month's (and year's) file.
    const days = within(table).getAllByRole('rowheader');
    expect(days).toHaveLength(7);
    expect(within(table).getAllByRole('cell')).toHaveLength(28);
    for (const cell of within(table).getAllByRole('cell')) expect(cell).toHaveTextContent(/\d (AM|PM) – \d/);
  });

  it('shows the full Privacy Policy text supplied for the site', async () => {
    renderRoute('/privacy');
    await screen.findByRole('heading', { level: 1, name: 'Privacy Policy' });
    expect(screen.getByText('Last Updated: October 1, 2026')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Location Information' })).toBeInTheDocument();
    expect(screen.getByText('We do not sell your personal information.')).toBeInTheDocument();
  });

  it('carries the Muhurta consultation advice in the Disclaimer', async () => {
    renderRoute('/disclaimer');
    expect(
      await screen.findByText(
        'For important life events, please consult a qualified astrologer for a personalized Muhurta.',
      ),
    ).toBeInTheDocument();
  });
});
