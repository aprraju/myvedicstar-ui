/**
 * API endpoint catalog. Paths are relative to `apiBaseUrl` (which includes the version, e.g.
 * `http://localhost:5275/api/v1`) and may be overridden per environment in runtime configuration (`endpoints`).
 * Defaults mirror the MyVedicDay OpenAPI document (`/openapi/v1.json`, operationIds in comments).
 */
export const defaultApiEndpoints = {
  /** GetTraditions */
  traditions: '/traditions',
  /** GetGlossary */
  glossary: '/panchang/glossary',
  /** GetPanchangTraditions */
  panchangTraditions: '/panchang/traditions',
  /** GetPanchangToday */
  panchangToday: '/panchang/today',
  /** GetPanchangTomorrow */
  panchangTomorrow: '/panchang/tomorrow',
  /** GetPanchangTenDays */
  panchangTenDays: '/panchang/ten-days',
  /** GetPanchangRange */
  panchangRange: '/panchang/range',
  /** GetPanchangMonth */
  panchangMonth: '/panchang/month/{year}/{month}',
  /** GetPanchangYear */
  panchangYear: '/panchang/year/{year}',
  /** GetPanchangForDate */
  panchangDate: '/panchang/{date}',
  /** ResolveLocation */
  locationsResolve: '/locations/resolve',
  locationsSearch: '/locations/search',
  locationsPostal: '/locations/postal',
  locationsReverse: '/locations/reverse',
  locationsTimezone: '/locations/timezone',
  locationsCountries: '/locations/countries',
  locationsRegions: '/locations/regions',
  locationsAddressCities: '/locations/address-cities',
  /** GetUpcomingFestivals */
  festivalsUpcoming: '/festivals/upcoming',
  /** GetMuhurtaActivities */
  muhurtaActivities: '/muhurta/activities',
  muhurtaNakshatras: '/muhurta/nakshatras',
  /** GetGoodTimes */
  muhurtaGoodTimes: '/muhurta/good-times',
  /** GetGoodTimesExplanation */
  muhurtaExplanation: '/muhurta/good-times/explanation',
  /** GetMuhurtaDaySummaries */
  muhurtaDaySummaries: '/muhurta/day-summaries',
  /** GetBestGoodTimes */
  muhurtaBestGoodTimes: '/muhurta/good-times/best',
  /**
   * MyVedicStar.Authorize.Api — POST, completes sign-in and returns the user's ID, display name, email and names. Same
   * base URL: API Management routes it (development: the Vite dev server proxies `/api/v1/auth` to the Authorize API).
   */
  authLogin: '/auth/login',
  authLogout: '/auth/logout',
  authProfile: '/auth/profile',
  authProfileSync: '/auth/profile/sync',
  userSettings: '/settings',
  savedLocations: '/settings/locations',
  savedLocation: '/settings/locations/{locationId}',
  /** Contact Us form submission (POST). */
  contactSubmit: '/email/send',
  /** Vedic Profiles — owned CRUD (list/create, read/replace/delete by id). */
  vedicProfiles: '/vedic-profiles',
  vedicProfile: '/vedic-profiles/{id}',
  /** KUN-05: the computed overview for one owned Astro Profile. Read-only. */
  kundaliOverview: '/kundali/{profileId}/overview',
  /**
   * KUN-15: the Ashtakoota comparison of two owned profiles. Outside the `sections` family on purpose - a comparison is
   * about a PAIR, not one profile's section. Placeholders are in the API's own order (A then B); the pairKey in the
   * response is order-independent, so a caller may request either way round.
   */
  kundaliComparison: '/kundali/comparisons/{profileA}/{profileB}',
  /** Several sections of one owned Astro Profile in one answer; `include` names them. */
  kundaliSections: '/kundali/{profileId}/sections',
  /** KUN-08: planetary detail, dignity and aspects for one owned Astro Profile. Read-only. */
  kundaliPlanets: '/kundali/{profileId}/sections/planets',
  /** KUN-07: one divisional chart for one owned Astro Profile. Read-only; `divisional` (1, 9, ...) is a query parameter. */
  kundaliCharts: '/kundali/{profileId}/sections/charts',
  /** KUN-09: dasha timeline for one owned Astro Profile. Read-only; `system` and `at` are query parameters. */
  kundaliDashas: '/kundali/{profileId}/sections/dashas',
  /** Dasha drill-down: the sub-periods of one period, one level per call (`system`, `path` query parameters). */
  kundaliDashaPeriods: '/kundali/{profileId}/sections/dashas/periods',
  /** Gochar: the nine transiting grahas against the natal chart at `at` (query parameter). */
  kundaliGochar: '/kundali/{profileId}/sections/gochar',
  /** KUN-10: yoga and dosha assessments for one owned Astro Profile. Read-only. */
  kundaliYogas: '/kundali/{profileId}/sections/yogas',
  /** KUN-11: Bhinnashtakavarga and Sarvashtakavarga for one owned Astro Profile. Read-only. */
  kundaliAshtakavarga: '/kundali/{profileId}/sections/ashtakavarga',
  /** Shodashvarga: all sixteen divisional charts in one response, one engine run. Read-only. */
  kundaliVargas: '/kundali/{profileId}/sections/vargas',
  /** Bhava (Chalit) table and chart, with drishti on each bhava madhya. Read-only. */
  kundaliBhavas: '/kundali/{profileId}/sections/bhavas',
  /** KUN-12: Shadbala and Bhava Bala for one owned Astro Profile. Read-only. */
  kundaliBala: '/kundali/{profileId}/sections/bala',
  /** KUN-20: the published capability boundary. Account-independent reference data. */
  kundaliCapabilities: '/kundali/capabilities',
  /** KUN-13: dated transits, Sade Sati and nullable graha positions for one owned Astro Profile. Read-only. */
  kundaliTransits: '/kundali/{profileId}/sections/transits',
  /** KP natal chart: planets and Placidus cusps with sign/star/sub/sub-sub lords, and significators. Read-only. */
  kundaliKp: '/kundali/{profileId}/sections/kp',
  /** KP ruling planets for a moment and place the caller chooses. Account-independent astronomy, signed-in only. */
  kundaliKpRulingPlanets: '/kundali/kp/ruling-planets',
  /** Jaimini: Chara karakas, Karakamsa and Swamsa charts, Arudha padas. Read-only. */
  kundaliJaimini: '/kundali/{profileId}/sections/jaimini',
  /** Upagrahas (Sun-based and Gulika/Mandi) with a chart placing them. Read-only. */
  kundaliUpagrahas: '/kundali/{profileId}/sections/upagrahas',
  /** KUN-16: optional traditional remedies, each bound to the finding it addresses. Read-only. */
  kundaliRemedies: '/kundali/{profileId}/sections/remedies',
  /** Basic details: birth data, the Panchang at birth and the astronomical constants. Read-only. */
  kundaliBasicDetails: '/kundali/{profileId}/sections/basic-details',
  /** The Avakhada chakra (favourable points and Ghatak reported unavailable with a reason). Read-only. */
  kundaliAvakhada: '/kundali/{profileId}/sections/avakhada',
  /** Natural, temporal and five-fold planetary friendship (BPHS 3.55-58). Read-only. */
  kundaliFriendship: '/kundali/{profileId}/sections/friendship',
  /** Jaimini Chara and Sthira karakas (BPHS 32). Read-only; `scheme` is a query parameter. */
  kundaliKarakas: '/kundali/{profileId}/sections/karakas',
  /** Baladi, Jagradadi and Deeptadi avasthas (BPHS 45). Read-only. */
  kundaliAvasthas: '/kundali/{profileId}/sections/avasthas',
  /** KUN-14 Varshaphal: annual chart, or the server's capability gap. Never client-derived. */
  kundaliVarshaphal: '/kundali/{profileId}/sections/varshaphal',
  /** KUN-13: alert subscriptions for one owned Astro Profile. GET reads, PUT replaces. */
  kundaliAlerts: '/kundali/{profileId}/alerts',
  /** KUN-14: evidence-based interpretations; `domain` is a query parameter (one domain narrated per call). */
  kundaliInterpretations: '/kundali/{profileId}/sections/interpretations',
  /** KUN-17: POST requests a report (202 with the report state). */
  kundaliReports: '/kundali/{profileId}/reports',
  /** KUN-17: GET reads a report's state and issues a fresh download lease. */
  kundaliReport: '/kundali/{profileId}/reports/{reportId}',
  /** KUN-17: GET streams the PDF; `expires` (the lease from `downloadUrl`) is a query parameter. */
  kundaliReportDownload: '/kundali/{profileId}/reports/{reportId}/download',
} as const;

export type ApiEndpointName = keyof typeof defaultApiEndpoints;
export type ApiEndpoints = Record<ApiEndpointName, string>;

/** Location resolution belongs to Day. Address and GeoNames lookups belong to Star. */
export function isStarRoute(path: string): boolean {
  // Every /locations route belongs to MyVedicDay: the GeoNames lookups moved there with the repository split.
  return /^\/(?:auth|settings|email|vedic-profiles|kundali)(?:\/|$)/.test(path);
}

/** Select a backend for every default template before applying explicit environment overrides. */
export function gatewayEndpoints(prefix: string): ApiEndpoints {
  return Object.fromEntries(
    Object.entries(defaultApiEndpoints).map(([name, path]) => {
      const base = prefix === '/myvedicday/api/v1' && isStarRoute(path) ? '/myvedicstar/api/v1' : prefix;
      return [name, base + path];
    }),
  ) as ApiEndpoints;
}

/** Placeholders each endpoint must contain — no more, no fewer. */
export const endpointPlaceholders: Record<ApiEndpointName, readonly string[]> = {
  traditions: [],
  glossary: [],
  panchangTraditions: [],
  panchangToday: [],
  panchangTomorrow: [],
  panchangTenDays: [],
  panchangRange: [],
  panchangMonth: ['year', 'month'],
  panchangYear: ['year'],
  panchangDate: ['date'],
  locationsResolve: [],
  locationsSearch: [],
  locationsPostal: [],
  locationsReverse: [],
  locationsTimezone: [],
  locationsCountries: [],
  locationsRegions: [],
  locationsAddressCities: [],
  festivalsUpcoming: [],
  muhurtaActivities: [],
  muhurtaNakshatras: [],
  muhurtaGoodTimes: [],
  muhurtaExplanation: [],
  muhurtaDaySummaries: [],
  muhurtaBestGoodTimes: [],
  authLogin: [],
  authLogout: [],
  authProfile: [],
  authProfileSync: [],
  userSettings: [],
  savedLocations: [],
  savedLocation: ['locationId'],
  contactSubmit: [],
  vedicProfiles: [],
  vedicProfile: ['id'],
  kundaliOverview: ['profileId'],
  kundaliComparison: ['profileA', 'profileB'],
  kundaliSections: ['profileId'],
  kundaliPlanets: ['profileId'],
  kundaliCharts: ['profileId'],
  kundaliDashas: ['profileId'],
  kundaliDashaPeriods: ['profileId'],
  kundaliGochar: ['profileId'],
  kundaliYogas: ['profileId'],
  kundaliAshtakavarga: ['profileId'],
  kundaliVargas: ['profileId'],
  kundaliBhavas: ['profileId'],
  kundaliBala: ['profileId'],
  kundaliCapabilities: [],
  kundaliTransits: ['profileId'],
  kundaliKp: ['profileId'],
  kundaliKpRulingPlanets: [],
  kundaliJaimini: ['profileId'],
  kundaliUpagrahas: ['profileId'],
  kundaliRemedies: ['profileId'],
  kundaliBasicDetails: ['profileId'],
  kundaliAvakhada: ['profileId'],
  kundaliFriendship: ['profileId'],
  kundaliKarakas: ['profileId'],
  kundaliAvasthas: ['profileId'],
  kundaliVarshaphal: ['profileId'],
  kundaliAlerts: ['profileId'],
  kundaliInterpretations: ['profileId'],
  kundaliReports: ['profileId'],
  kundaliReport: ['profileId', 'reportId'],
  kundaliReportDownload: ['profileId', 'reportId'],
};

const TEMPLATE_PATTERN = /^\/[A-Za-z0-9_\-./{}]*$/;

/**
 * Returns a problem description, or undefined when the template is safe: relative to the base URL (so configuration
 * can never send requests to another host), no `..` segments, and exactly the required placeholders.
 */
export function validateEndpointTemplate(name: ApiEndpointName, template: string): string | undefined {
  if (!TEMPLATE_PATTERN.test(template) || template.startsWith('//')) {
    return 'must be a path relative to apiBaseUrl, e.g. "/panchang/today"';
  }
  if (template.split('/').some((segment) => segment === '..' || segment === '.')) {
    return 'must not contain "." or ".." segments';
  }
  const found = [...template.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort();
  const expected = [...endpointPlaceholders[name]].sort();
  if (found.join(',') !== expected.join(',') || /[{}]/.test(template.replace(/\{[A-Za-z]+\}/g, ''))) {
    return expected.length
      ? `must contain exactly the placeholders ${expected.map((p) => `{${p}}`).join(', ')}`
      : 'must not contain placeholders';
  }
  return undefined;
}

/** Fills `{placeholders}` with URL-encoded values, e.g. ("/panchang/{date}", {date: "2026-09-29"}). */
export function expandEndpoint(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{([A-Za-z]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Missing value for {${key}} in ${template}`);
    return encodeURIComponent(String(value));
  });
}
