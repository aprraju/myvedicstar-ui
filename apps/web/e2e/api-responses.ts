import { createRequire } from 'node:module';

import type {
  BestGoodTimesResponse,
  DaySummariesResponse,
  FestivalsResponse,
  GoodTimeExplanationResponse,
  GoodTimesResponse,
  MuhurtaActivitiesResponse,
  PanchangResponse,
  ResolvedLocation,
  TraditionsResponse,
  UserInfo,
} from '@myvedicstar/contracts';

import { buildPanchangMonth } from '../../../packages/testing/src/month';

// Playwright loads specs as native ESM, where JSON needs import attributes; read the shared fixtures with require.
const require = createRequire(import.meta.url);
const fixture = <T>(name: string): T => require(`../../../packages/testing/src/fixtures/${name}.json`) as T;
const fixtures = {
  austinDay: fixture<PanchangResponse>('panchang-austin-telugu-2026-09-29'),
  hyderabadDay: fixture<PanchangResponse>('panchang-hyderabad-all-2026-09-29'),
  austin: fixture<ResolvedLocation>('location-austin'),
  hyderabad: fixture<ResolvedLocation>('location-hyderabad-coordinates'),
  notFound: fixture<object>('problem-place-not-found'),
  traditions: fixture<TraditionsResponse>('traditions'),
  festivals: fixture<FestivalsResponse>('festivals-austin-telugu-2026-10-01'),
  userInfo: fixture<UserInfo>('user-info'),
  activities: fixture<MuhurtaActivitiesResponse>('muhurta-activities'),
  austinGoodTimes: fixture<GoodTimesResponse>('muhurta-good-times-austin-general-2026-09-29'),
  hyderabadGoodTimes: fixture<GoodTimesResponse>('muhurta-good-times-hyderabad-general-2026-09-29'),
  austinBusiness: fixture<GoodTimesResponse>('muhurta-good-times-austin-business-2026-10-01'),
  explanation: fixture<GoodTimeExplanationResponse>('muhurta-explanation-austin-general-2026-10-20'),
  best: fixture<BestGoodTimesResponse>('muhurta-good-times-best-austin-business-2026-10-02'),
  monthBusiness: fixture<DaySummariesResponse>('muhurta-day-summaries-austin-business-2026-10'),
};

export function panchangMonthFixture(year: number, month: number): PanchangResponse {
  return buildPanchangMonth(fixtures.austinDay, year, month);
}

const isHyderabad = (url: URL) =>
  url.searchParams.get('latitude')?.startsWith('17.') ||
  /hyderabad/i.test(url.searchParams.get('place') ?? '');

/** The MyVedicDay API as captured fixtures. Shared by the browser tests and the emulator test (apps/mobile/smoke). */
export function apiResponse(url: URL): { status?: number; json?: unknown; body?: string } {
  if (url.pathname.endsWith('/traditions')) return { json: fixtures.traditions };
  if (url.pathname.endsWith('/festivals/upcoming')) return { json: fixtures.festivals };
  if (url.pathname.endsWith('/auth/login')) return { json: fixtures.userInfo };
  if (url.pathname.endsWith('/settings'))
    return {
      json: {
        defaultTradition: null,
        defaultLocationId: null,
        defaultLocation: null,
        revision: 0,
        chartStyle: 'south-indian',
        ayanamsa: 'lahiri',
      },
    };
  if (url.pathname.endsWith('/settings/locations')) return { json: [] };
  if (url.pathname.endsWith('/muhurta/nakshatras'))
    return {
      json: {
        language: 'en',
        nakshatras: [
          { key: 'Ashwini', name: 'Ashwini', order: 1 },
          { key: 'Bharani', name: 'Bharani', order: 2 },
        ],
      },
    };
  if (url.pathname.endsWith('/muhurta/activities')) return { json: fixtures.activities };
  if (url.pathname.endsWith('/muhurta/good-times/explanation')) {
    return { json: fixtures.explanation };
  }
  if (url.pathname.endsWith('/muhurta/good-times/best')) return { json: fixtures.best };
  if (url.pathname.endsWith('/muhurta/day-summaries')) return { json: fixtures.monthBusiness };
  if (url.pathname.endsWith('/muhurta/good-times')) {
    if (url.searchParams.get('activity') === 'business') return { json: fixtures.austinBusiness };
    return {
      json: isHyderabad(url) ? fixtures.hyderabadGoodTimes : fixtures.austinGoodTimes,
    };
  }
  if (url.pathname.endsWith('/contact')) return { status: 202, body: '' };
  if (url.pathname.endsWith('/locations/resolve')) {
    if (/nowhere/i.test(url.searchParams.get('place') ?? '')) {
      return { status: 400, json: fixtures.notFound };
    }
    return { json: isHyderabad(url) ? fixtures.hyderabad : fixtures.austin };
  }
  const month = /\/panchang\/month\/(\d{4})\/(\d{1,2})$/.exec(url.pathname);
  if (month) {
    return {
      json: buildPanchangMonth(fixtures.austinDay, Number(month[1]), Number(month[2])),
    };
  }
  return { json: isHyderabad(url) ? fixtures.hyderabadDay : fixtures.austinDay };
}

/** A returning visitor's place, as the app stores it. */
export const SAVED_LOCATION = {
  id: '30.27,-97.74',
  label: 'Austin, Texas',
  fullName: 'Austin, Texas, United States',
  latitude: 30.27,
  longitude: -97.74,
  timeZone: 'America/Chicago',
  countryCode: 'US',
  source: 'search',
};
