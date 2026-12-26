import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { axeViolations } from '../../test/axe';
import { renderRoute } from '../../test/render';

const footer = () => screen.getByRole('contentinfo');

describe('Site footer', () => {
  it('shows My Vedic Star, Help and Legal links, copyright and the informational notice to everyone', async () => {
    const { container } = renderRoute('/about');
    await screen.findByRole('heading', { level: 1, name: 'About Us' });
    const link = (name: string) => within(footer()).getByRole('link', { name });
    expect(link('About Us')).toHaveAttribute('href', '/about');
    expect(link('How It Works')).toHaveAttribute('href', '/how-it-works');
    expect(link('Help / FAQ')).toHaveAttribute('href', '/help');
    // Signed-out visitors write to us by email.
    expect(link('Contact Us')).toHaveAttribute('href', 'mailto:contact@myvedicstar.com');
    expect(link('Privacy Policy')).toHaveAttribute('href', '/privacy');
    expect(link('Terms of Use')).toHaveAttribute('href', '/terms');
    expect(link('Disclaimer')).toHaveAttribute('href', '/disclaimer');
    expect(link('Cookie Policy')).toHaveAttribute('href', '/cookies');
    expect(link('Accessibility')).toHaveAttribute('href', '/accessibility');
    expect(footer()).toHaveTextContent(`© ${new Date().getFullYear()} My Vedic Star. All rights reserved.`);
    expect(footer()).toHaveTextContent('Traditional Vedic guidance for informational purposes.');
    expect(footer()).toHaveTextContent(
      'Important decisions should not rely solely on information provided by My Vedic Star.',
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it('hides Explore from signed-out visitors', async () => {
    renderRoute('/about', { auth: createInMemoryAuthClient() });
    await screen.findByRole('heading', { level: 1, name: 'About Us' });
    expect(
      within(footer()).queryByRole('link', { name: /Beta Feedback|Report an Issue/ }),
    ).not.toBeInTheDocument();
    expect(within(footer()).queryByRole('heading', { name: 'Explore' })).not.toBeInTheDocument();
    expect(within(footer()).queryByRole('link', { name: 'Panchang' })).not.toBeInTheDocument();
  });

  it('shows Explore to signed-in users, with future features marked coming soon', async () => {
    renderRoute('/about', { auth: createInMemoryAuthClient({ user: { id: 'u1' } }) });
    await screen.findByRole('heading', { level: 1, name: 'About Us' });
    const explore = within(footer()).getByRole('region', { name: 'Explore' });
    expect(within(explore).getByRole('link', { name: "Today's Panchang" })).toHaveAttribute(
      'href',
      '/calendar',
    );
    expect(within(explore).getByRole('link', { name: 'Find a Good Time' })).toHaveAttribute(
      'href',
      '/good-time',
    );
    expect(within(explore).getByRole('link', { name: 'Panchang' })).toHaveAttribute('href', '/calendar');
    expect(within(explore).queryByRole('link', { name: /Compatibility|Matrimony/ })).not.toBeInTheDocument();
    expect(explore).toHaveTextContent('Compatibility Coming soon');
    expect(explore).toHaveTextContent('Matrimony Coming soon');
  });

  it('lists feedback, issues and contact under Help as plain links for signed-in users', async () => {
    renderRoute('/about', { auth: createInMemoryAuthClient({ user: { id: 'u1' } }) });
    await screen.findByRole('heading', { level: 1, name: 'About Us' });
    const help = within(footer()).getByRole('region', { name: 'Help' });
    expect(
      within(help)
        .getAllByRole('link')
        .map((item) => [item.textContent, item.getAttribute('href')]),
    ).toEqual([
      ['Help / FAQ', '/help'],
      ['Beta Feedback', '/contact?reason=feedback'],
      ['Report an Issue', '/contact?reason=technical'],
      ['Contact Us', '/contact'],
    ]);
  });

  it('gives signed-in users the same three as a row of icon links for phones and tablets', async () => {
    renderRoute('/about', { auth: createInMemoryAuthClient({ user: { id: 'u1' } }) });
    await screen.findByRole('heading', { level: 1, name: 'About Us' });
    const row = within(footer()).getByRole('list', { name: 'Feedback and support' });
    expect(
      within(row)
        .getAllByRole('link')
        .map((item) => [item.textContent, item.getAttribute('href')]),
    ).toEqual([
      ['Feedback', '/contact?reason=feedback'],
      ['Report issue', '/contact?reason=technical'],
      ['Contact', '/contact'],
    ]);
  });
});
