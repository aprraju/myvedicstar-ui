import type { VedicProfile } from '@myvedicstar/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createInMemoryAuthClient } from '../../shared/auth';
import { renderApp } from '../../test/render';
import { AstroProfileFormScreen } from './AstroProfileForm';
import { AstroProfilesScreen } from './AstroProfilesScreen';

const auth = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Test User' } });
const routes = { 'astro-profiles/index': AstroProfilesScreen, 'astro-profiles/[id]': AstroProfileFormScreen };

const ID = '11111111-1111-4111-8111-111111111111';
const stored: VedicProfile = {
  id: ID,
  revision: 3,
  name: 'Sample Person',
  dateOfBirth: '1990-04-05',
  birthTimeMode: 'Known',
  birthTime: '18:30:00',
  birthTimeFrom: '18:30:00',
  birthTimeTo: '18:30:00',
  timeAccuracyNote: null,
  locationName: 'Austin, Texas',
  latitude: 30.27,
  longitude: -97.74,
  timezoneId: 'America/Chicago',
  gender: 'Female',
  occupation: null,
  relationship: 'Self',
  customRelationship: null,
};

/** An in-memory `/vedic-profiles` with revision checks. */
function backend(initial: VedicProfile[]) {
  const state = { profiles: initial, writes: [] as { method: string; body?: Record<string, unknown> }[] };
  const respond = (url: URL, init?: RequestInit) => {
    const match = /\/vedic-profiles(?:\/([^/]+))?$/.exec(url.pathname);
    if (!match) return undefined;
    const method = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
    if (method !== 'GET') state.writes.push({ method, ...(body && { body }) });
    const current = state.profiles.find((profile) => profile.id === match[1]);
    if (method === 'POST') {
      const created = { ...body, id: ID, revision: 1 } as unknown as VedicProfile;
      state.profiles = [...state.profiles, created];
      return { status: 201, body: created };
    }
    if (method === 'PUT' && current) {
      if (body?.revision !== current.revision)
        return { status: 409, body: { title: 'Conflict', status: 409 } };
      const next = { ...current, ...body, revision: current.revision + 1 } as VedicProfile;
      state.profiles = [next];
      return { status: 200, body: next };
    }
    if (method === 'DELETE') {
      state.profiles = [];
      return { status: 204, body: undefined };
    }
    return { status: 200, body: match[1] ? current : state.profiles };
  };
  return { state, respond };
}

const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

describe('Astro Profiles', () => {
  it('adds the first profile with the account name, a typed date and time, and a searched place', async () => {
    const { state, respond } = backend([]);
    await renderApp(routes, { auth: auth(), fetchOverride: respond, initialUrl: '/astro-profiles' });
    expect(await screen.findByText('No profiles yet. Add one to get started.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add Astro Profile' }));

    expect((await screen.findByLabelText('Name')).props.value).toMatch(/^Asha/);
    const save = () => screen.getByRole('button', { name: 'Save' });
    expect(save().props.accessibilityState).toMatchObject({ disabled: true });
    await type('Name', 'Sample Person');
    await type('Day', '5');
    await type('Month', '4');
    await type('Year', '1990');
    await type('Time: Hour', '6');
    await type('Time: Minute', '30');
    await fireEvent.press(screen.getByRole('radio', { name: 'PM' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Choose birth location' }));
    await type('City, ZIP code or coordinates', 'Austin, Texas');
    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Use this location' }));
    await fireEvent.press(save());

    expect(await screen.findByRole('button', { name: 'Sample Person, Self' })).toBeTruthy();
    expect(state.writes).toEqual([
      {
        method: 'POST',
        body: expect.objectContaining({
          name: 'Sample Person',
          dateOfBirth: '1990-04-05',
          birthTimeMode: 'Known',
          birthTime: '18:30:00',
          birthTimeFrom: '18:30:00',
          birthTimeTo: '18:30:00',
          timezoneId: 'America/Chicago',
          relationship: 'Self',
        }) as unknown,
      },
    ]);
  });

  it('explains an impossible date and a time range in the wrong order, and keeps Save off', async () => {
    const { respond } = backend([stored]);
    await renderApp(routes, { auth: auth(), fetchOverride: respond, initialUrl: `/astro-profiles/${ID}` });
    expect((await screen.findByLabelText('Year')).props.value).toBe('1990');
    await type('Month', '2');
    await type('Day', '30');
    expect(screen.getByText('Enter a real date that is not in the future.')).toBeTruthy();
    await type('Day', '3');
    await fireEvent.press(screen.getByRole('radio', { name: 'Approximate' }));
    // The known time becomes the start; an earlier evening end is an ordering problem across midnight.
    expect(screen.getByLabelText('From: Hour').props.value).toBe('6');
    await type('To: Hour', '5');
    await type('To: Minute', '00');
    expect(screen.getByText(/must not cross midnight/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('never overwrites a newer version: it asks to refresh, then saves on top of it', async () => {
    const { state, respond } = backend([stored]);
    await renderApp(routes, { auth: auth(), fetchOverride: respond, initialUrl: `/astro-profiles/${ID}` });
    await screen.findByLabelText('Name');
    state.profiles = [{ ...stored, revision: 4, name: 'Changed Elsewhere' }];
    await type('Occupation', 'Teacher');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Refresh and retry' }));
    expect((await screen.findByLabelText('Name')).props.value).toBe('Changed Elsewhere');
    await type('Occupation', 'Teacher');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: 'Changed Elsewhere, Self' })).toBeTruthy();
    expect(state.profiles[0]).toMatchObject({ revision: 5, occupation: 'Teacher' });
  });

  it('deletes only after confirmation', async () => {
    const { state, respond } = backend([stored]);
    await renderApp(routes, { auth: auth(), fetchOverride: respond, initialUrl: '/astro-profiles' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Sample Person, Self' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));
    expect(state.writes).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete Sample Person' }));
    expect(await screen.findByText('No profiles yet. Add one to get started.')).toBeTruthy();
    expect(state.writes).toEqual([{ method: 'DELETE' }]);
  });

  it('requires signing in', async () => {
    const { state, respond } = backend([stored]);
    await renderApp(routes, { fetchOverride: respond, initialUrl: '/astro-profiles' });
    expect(await screen.findByText('Please sign in to continue.')).toBeTruthy();
    await waitFor(() => expect(state.writes).toEqual([]));
  });
});
