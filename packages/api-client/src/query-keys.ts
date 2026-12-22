import type {
  BestGoodTimesParams,
  DaySummariesParams,
  GoodTimesParams,
  LocationParams,
  PanchangParams,
} from './client';

/**
 * Query keys for every cached read. Location, tradition and language are part of each Panchang key so data for one
 * place, tradition or language is never shown for another.
 */
export const queryKeys = {
  panchang: {
    all: ['panchang'] as const,
    today: (params: PanchangParams, localDate?: string) =>
      ['panchang', 'today', normalize(params), localDate ?? null] as const,
    date: (date: string, params: PanchangParams) => ['panchang', 'date', date, normalize(params)] as const,
    tenDays: (params: PanchangParams) => ['panchang', 'ten-days', normalize(params)] as const,
    range: (start: string, days: number, params: PanchangParams) =>
      ['panchang', 'range', start, days, normalize(params)] as const,
    month: (year: number, month: number, params: PanchangParams) =>
      ['panchang', 'month', year, month, normalize(params)] as const,
    year: (year: number, params: PanchangParams) => ['panchang', 'year', year, normalize(params)] as const,
    traditions: (language: string | undefined) => ['panchang', 'traditions', language ?? null] as const,
    glossary: (tradition: string | undefined, language: string | undefined) =>
      ['panchang', 'glossary', tradition ?? null, language ?? null] as const,
  },
  locations: {
    resolve: (location: LocationParams) => ['locations', 'resolve', normalizeLocation(location)] as const,
  },
  traditions: {
    list: (language: string | undefined) => ['traditions', 'list', language ?? null] as const,
  },
  festivals: {
    upcoming: (params: PanchangParams, days: number) =>
      ['festivals', 'upcoming', days, normalize(params)] as const,
  },
  muhurta: {
    nakshatras: ['muhurta', 'nakshatras'] as const,
    activities: (tradition: string | undefined, language: string | undefined) =>
      ['muhurta', 'activities', tradition ?? null, language ?? null] as const,
    /** Location, tradition, language, date, activity and (for Other) the text are all part of the key. */
    goodTimes: (params: GoodTimesParams) => ['muhurta', 'good-times', goodTimesKey(params)] as const,
    explanation: (params: GoodTimesParams) => ['muhurta', 'explanation', goodTimesKey(params)] as const,
    daySummaries: (start: string, days: number, params: DaySummariesParams) =>
      [
        'muhurta',
        'day-summaries',
        start,
        days,
        params.activity ?? null,
        otherTextKey(params.activity, params.otherText),
        params.nakshatra?.trim().toLowerCase() || null,
        normalize(params),
      ] as const,
    bestGoodTimes: (params: BestGoodTimesParams) =>
      [
        'muhurta',
        'best',
        {
          ...normalize(params),
          activity: params.activity ?? null,
          otherText: otherTextKey(params.activity, params.otherText),
          nakshatra: params.nakshatra?.trim().toLowerCase() || null,
          count: params.count ?? null,
          days: params.days ?? null,
        },
      ] as const,
  },
  auth: {
    /** Per signed-in user, so another user's profile is never shown. */
    userInfo: (userId: string) => ['auth', 'userinfo', userId] as const,
  },
  kundali: {
    /** Keyed by profile AND user, so a result is never served for somebody else's profile. */
    overview: (userId: string, profileId: string) => ['kundali', 'overview', userId, profileId] as const,
    planets: (userId: string, profileId: string) => ['kundali', 'planets', userId, profileId] as const,
    /** KUN-07. The division is part of the key: a D9 must never be served for a D1. */
    chart: (userId: string, profileId: string, divisions: number) =>
      ['kundali', 'chart', userId, profileId, divisions] as const,
    /**
     * System and instant are part of the key: a timeline for one system or moment is never served for another. `at` is
     * the resolved instant the caller asked for, `null` meaning "server now", so the response's own `at` echo is what
     * the UI uses to place the path rather than an assumed local clock.
     */
    gochar: (userId: string, profileId: string, at: string | null) =>
      ['kundali', 'gochar', userId, profileId, at] as const,
    dashas: (userId: string, profileId: string, system: string, at: string | null) =>
      ['kundali', 'dashas', userId, profileId, system, at] as const,
    dashaPeriods: (userId: string, profileId: string, system: string, path: string) =>
      ['kundali', 'dashaPeriods', userId, profileId, system, path] as const,
    bala: (userId: string, profileId: string) => ['kundali', 'bala', userId, profileId] as const,
    /** All sixteen vargas for one profile, one cache entry. */
    vargas: (userId: string, profileId: string) => ['kundali', 'vargas', userId, profileId] as const,
    bhavas: (userId: string, profileId: string) => ['kundali', 'bhavas', userId, profileId] as const,
    /** Account-independent: no user or profile in the key, because the answer does not depend on either. */
    capabilities: () => ['kundali', 'capabilities'] as const,
    /**
     * KUN-15. Keyed by user and by BOTH profiles: a comparison belongs to a pair and an account, and a result must never
     * be served for another pair or for somebody else's profiles. Order is preserved as requested - the API's pairKey is
     * order-independent, but the key stays literal so a cached A/B answer is never handed to a B/A caller by accident.
     */
    comparison: (userId: string, profileA: string, profileB: string, bride: string | null = null) =>
      ['kundali', 'comparison', userId, profileA, profileB, bride] as const,
    /** KUN-10. Same user+profile scoping as overview, for the same reason. */
    yogas: (userId: string, profileId: string) => ['kundali', 'yogas', userId, profileId] as const,
    /** KUN-11. Same user+profile scoping as overview, for the same reason. */
    ashtakavarga: (userId: string, profileId: string) =>
      ['kundali', 'ashtakavarga', userId, profileId] as const,
    /** KUN-13. Alerts are per profile and per user, like every other section read. */
    transits: (userId: string, profileId: string) => ['kundali', 'transits', userId, profileId] as const,
    kp: (userId: string, profileId: string) => ['kundali', 'kp', userId, profileId] as const,
    jaimini: (userId: string, profileId: string, scheme: string) =>
      ['kundali', 'jaimini', userId, profileId, scheme] as const,
    upagrahas: (userId: string, profileId: string) => ['kundali', 'upagrahas', userId, profileId] as const,
    kpRulingPlanets: (latitude: number, longitude: number, timezoneId: string, at: string) =>
      ['kundali', 'kp-ruling-planets', latitude, longitude, timezoneId, at] as const,
    remedies: (userId: string, profileId: string) => ['kundali', 'remedies', userId, profileId] as const,
    /** Chart-details sections (basic details, avakhada, friendship, karakas, avasthas); `variant` is the karaka scheme. */
    details: (userId: string, profileId: string, section: string, variant: string | null = null) =>
      ['kundali', 'details', section, userId, profileId, variant] as const,
    varshaphal: (userId: string, profileId: string) => ['kundali', 'varshaphal', userId, profileId] as const,
    alerts: (userId: string, profileId: string) => ['kundali', 'alerts', userId, profileId] as const,
    /** One domain's narration attempt (KUN-14): the API narrates only the requested domain, so each is its own entry. */
    interpretations: (userId: string, profileId: string, domain: string) =>
      ['kundali', 'interpretations', userId, profileId, domain] as const,
  },
} as const;

function normalize({ location, tradition, language }: PanchangParams) {
  return {
    location: normalizeLocation(location),
    tradition: tradition ?? null,
    language: language ?? null,
  } satisfies Record<keyof PanchangParams, unknown>;
}

function goodTimesKey(params: GoodTimesParams) {
  return {
    ...normalize(params),
    date: params.date ?? null,
    activity: params.activity ?? null,
    otherText: otherTextKey(params.activity, params.otherText),
    nakshatra: params.nakshatra?.trim().toLowerCase() || null,
  } satisfies Record<keyof GoodTimesParams, unknown>;
}

function otherTextKey(activity: string | undefined, otherText: string | undefined) {
  return activity === 'other' ? (otherText?.trim().toLowerCase() ?? null) : null;
}

/** Decimal places kept for coordinates in keys and requests (~11 m), so GPS jitter reuses cached results. */
export const KEY_COORDINATE_DECIMALS = 4;

const roundKeyCoordinate = (value: number | undefined) =>
  value === undefined
    ? null
    : Math.round(value * 10 ** KEY_COORDINATE_DECIMALS) / 10 ** KEY_COORDINATE_DECIMALS;

function normalizeLocation(location: LocationParams) {
  return {
    place: location.place?.trim().toLowerCase() ?? null,
    latitude: roundKeyCoordinate(location.latitude),
    longitude: roundKeyCoordinate(location.longitude),
    timeZone: location.timeZone?.trim() ?? null,
  };
}
