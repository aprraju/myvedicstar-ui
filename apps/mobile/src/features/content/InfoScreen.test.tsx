import { screen } from '@testing-library/react-native';

import { buildDocuments } from '../../../scripts/sync-documents';
import { renderApp } from '../../test/render';
import documents from './documents.json';
import { InfoScreen } from './InfoScreen';

const open = (page: string) => renderApp({ 'info/[page]': InfoScreen }, { initialUrl: `/info/${page}` });

describe('information pages (mobile)', () => {
  it('holds the same text as the web pages', () => {
    // Failing? Run `npm run sync:documents -w @myvedicstar/mobile` after editing a page.
    expect(documents).toEqual(JSON.parse(buildDocuments()));
  });

  it.each([
    ['about', 'About Us'],
    ['howItWorks', 'How It Works'],
    ['privacy', 'Privacy Policy'],
    ['terms', 'Terms of Use'],
    ['disclaimer', 'Disclaimer'],
    ['cookies', 'Cookie Policy'],
    ['accessibility', 'Accessibility'],
    ['help', 'Help'],
  ])('shows %s without signing in', async (page, title) => {
    await open(page);
    expect((await screen.findAllByRole('header', { name: title })).length).toBeGreaterThan(0);
  });

  it('says so when a page does not exist', async () => {
    await open('nothing');
    expect(await screen.findByText(/couldn't find that page/)).toBeTruthy();
  });
});
