import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import {
  DEFAULT_CHART_STYLE,
  LEGACY_CHART_STYLE_KEY,
  resetChartStyleSession,
  resolveChartStyle,
  useChartStyle,
} from './useChartStyle';

function Probe() {
  const [style, setStyle] = useChartStyle();
  return (
    <>
      <output aria-label="Current style">{style}</output>
      <fieldset aria-label="Chart style">
        {(['north-indian', 'south-indian', 'east-indian'] as const).map((option) => (
          <label key={option}>
            <input
              type="radio"
              name="probe-style"
              checked={style === option}
              onChange={() => setStyle(option)}
            />
            {
              {
                'north-indian': 'North Indian',
                'south-indian': 'South Indian',
                'east-indian': 'East Indian',
              }[option]
            }
          </label>
        ))}
      </fieldset>
    </>
  );
}

const settings = (overrides: Record<string, unknown> = {}) => ({
  defaultTradition: 'telugu',
  defaultLocationId: null,
  defaultLocation: null,
  revision: 3,
  chartStyle: 'north-indian',
  ayanamsa: 'lahiri',
  ...overrides,
});

function backend(initial: ReturnType<typeof settings>) {
  let current = initial;
  const saves: Record<string, unknown>[] = [];
  server.use(
    http.get(`${TEST_API_BASE_URL}/api/v1/settings`, () => HttpResponse.json(current)),
    http.put(`${TEST_API_BASE_URL}/api/v1/settings`, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      saves.push(body);
      current = { ...current, ...body, revision: current.revision + 1 };
      return HttpResponse.json(current);
    }),
  );
  return { saves };
}
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1' } });
const shown = () => screen.getByRole('status', { name: 'Current style' });

beforeEach(() => resetChartStyleSession());

describe('useChartStyle', () => {
  it('defaults to South Indian when nothing is chosen', () => {
    expect(DEFAULT_CHART_STYLE).toBe('south-indian');
    expect(resolveChartStyle(undefined, undefined)).toBe('south-indian');
    expect(resolveChartStyle('east-indian', undefined)).toBe('east-indian');
    expect(resolveChartStyle('east-indian', 'north-indian')).toBe('north-indian');
  });

  it('signed out: starts South Indian and keeps a switch for this tab only', async () => {
    renderWithProviders(<Probe />);
    expect(shown()).toHaveTextContent('south-indian');
    await userEvent.click(screen.getByRole('radio', { name: 'East Indian' }));
    expect(shown()).toHaveTextContent('east-indian');
    expect(window.localStorage.getItem(`mvs.${LEGACY_CHART_STYLE_KEY}`)).toBeNull();
  });

  it("signed in: draws the account's saved style and the switch updates that setting", async () => {
    const { saves } = backend(settings());
    const { services } = renderWithProviders(<Probe />, { auth: signedIn() });
    await waitFor(() => expect(shown()).toHaveTextContent('north-indian'));
    await userEvent.click(screen.getByRole('radio', { name: 'East Indian' }));
    expect(shown()).toHaveTextContent('east-indian');
    await waitFor(() =>
      expect(saves).toEqual([
        { defaultTradition: 'telugu', defaultLocationId: null, revision: 3, chartStyle: 'east-indian' },
      ]),
    );
    await waitFor(() =>
      expect(services.queryClient.getQueryData(['auth', 'settings', 'u1'])).toMatchObject({
        chartStyle: 'east-indian',
        revision: 4,
      }),
    );
    expect(shown()).toHaveTextContent('east-indian');
  });

  it('moves a device-only choice into an account that has never saved settings, once', async () => {
    window.localStorage.setItem(`mvs.${LEGACY_CHART_STYLE_KEY}`, JSON.stringify('east-indian'));
    const { saves } = backend(settings({ revision: 0, chartStyle: 'south-indian', defaultTradition: null }));
    renderWithProviders(<Probe />, { auth: signedIn() });
    await waitFor(() =>
      expect(saves).toEqual([
        { defaultTradition: null, defaultLocationId: null, revision: 0, chartStyle: 'east-indian' },
      ]),
    );
    expect(shown()).toHaveTextContent('east-indian');
    expect(window.localStorage.getItem(`mvs.${LEGACY_CHART_STYLE_KEY}`)).toBeNull();
  });

  it('keeps the account setting over a device-only choice when the account already has settings', async () => {
    window.localStorage.setItem(`mvs.${LEGACY_CHART_STYLE_KEY}`, JSON.stringify('east-indian'));
    const { saves } = backend(settings({ chartStyle: 'south-indian' }));
    renderWithProviders(<Probe />, { auth: signedIn() });
    await waitFor(() => expect(window.localStorage.getItem(`mvs.${LEGACY_CHART_STYLE_KEY}`)).toBeNull());
    expect(shown()).toHaveTextContent('south-indian');
    expect(saves).toHaveLength(0);
  });
});
