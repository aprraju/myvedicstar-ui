import {
  type AddSavedLocation,
  bestGoodTimesResponseSchema,
  type ContactRequest,
  contactResponseSchema,
  type DashaSystem,
  daySummariesResponseSchema,
  type DivisionalChartResponse,
  divisionalChartResponseSchema,
  festivalsResponseSchema,
  geographyOptionsSchema,
  glossaryResponseSchema,
  goodTimeExplanationResponseSchema,
  goodTimesResponseSchema,
  type InterpretationDomain,
  type KarakaScheme,
  type KundaliAlerts,
  kundaliAlertsSchema,
  type KundaliAlertSubscriptionRequest,
  type KundaliAshtakavarga,
  kundaliAshtakavargaSchema,
  type KundaliAshtakootaComparison,
  kundaliAshtakootaComparisonSchema,
  type KundaliAvakhada,
  kundaliAvakhadaSchema,
  type KundaliAvasthas,
  kundaliAvasthasSchema,
  type KundaliBala,
  kundaliBalaSchema,
  type KundaliBasicDetails,
  kundaliBasicDetailsSchema,
  type KundaliBhavas,
  kundaliBhavasSchema,
  type KundaliCapabilities,
  kundaliCapabilitiesSchema,
  type KundaliDashaPeriods,
  kundaliDashaPeriodsSchema,
  type KundaliDashaTimeline,
  kundaliDashaTimelineSchema,
  type KundaliFriendship,
  kundaliFriendshipSchema,
  type KundaliGochar,
  kundaliGocharSchema,
  type KundaliInterpretations,
  kundaliInterpretationsSchema,
  type KundaliJaimini,
  kundaliJaiminiSchema,
  type KundaliKarakas,
  kundaliKarakasSchema,
  type KundaliKp,
  type KundaliKpRulingPlanets,
  kundaliKpRulingPlanetsSchema,
  kundaliKpSchema,
  type KundaliOverview,
  kundaliOverviewSchema,
  type KundaliPlanets,
  kundaliPlanetsSchema,
  type KundaliRemediesSection,
  kundaliRemediesSectionSchema,
  type KundaliTransitsSection,
  kundaliTransitsSectionSchema,
  type KundaliUpagrahas,
  kundaliUpagrahasSchema,
  type KundaliVargas,
  kundaliVargasSchema,
  type KundaliYogas,
  kundaliYogasSchema,
  locationReverseResponseSchema,
  locationSchema,
  locationSearchResponseSchema,
  locationTimezoneResponseSchema,
  muhurtaActivitiesResponseSchema,
  muhurtaNakshatrasResponseSchema,
  panchangResponseSchema,
  panchangTraditionsResponseSchema,
  type ProfileUpdate,
  type ReplaceVedicProfileRequest,
  reportDownloadLease,
  type ReportRequest,
  type ReportResponse,
  reportResponseSchema,
  savedLocationSchema,
  type SaveSettings,
  traditionsResponseSchema,
  userInfoSchema,
  userProfileSchema,
  userSettingsSchema,
  type VarshaphalResponse,
  varshaphalResponseSchema,
  type VedicProfile,
  type VedicProfileRequest,
  vedicProfileSchema,
  type VedicProfileSummary,
  vedicProfileSummarySchema,
} from '@myvedicstar/contracts';
import { z } from 'zod';

import {
  type ApiEndpointName,
  type ApiEndpoints,
  defaultApiEndpoints,
  expandEndpoint,
  validateEndpointTemplate,
} from './endpoints';
import { ApiError } from './errors';
import { createSectionBundle } from './section-bundle';
import {
  createHttpTransport,
  type HttpTransport,
  type HttpTransportOptions,
  type QueryValue,
} from './transport';

/**
 * A location as the backend accepts it: a place (`City, State[, Country]`), coordinates, or a place disambiguated by
 * coordinates. `timeZone` is optional; the location's own zone always wins on the server.
 */
export interface LocationParams {
  place?: string | undefined;
  latitude?: number | undefined;
  longitude?: number | undefined;
  timeZone?: string | undefined;
}

export interface PanchangParams {
  location: LocationParams;
  tradition?: string | undefined;
  language?: string | undefined;
}

/** What to evaluate in Find a Good Time. */
export interface GoodTimesParams extends PanchangParams {
  /** Local date `yyyy-MM-dd`; the location's today when omitted. */
  date?: string | undefined;
  /** Activity key from `/muhurta/activities`; `general` when omitted. */
  activity?: string | undefined;
  /** Required with `activity: 'other'`. */
  otherText?: string | undefined;
  /** Optional birth star name from the Nakshatra catalog. */
  nakshatra?: string | undefined;
}

/** What to search in "Next best times". */
export interface BestGoodTimesParams extends PanchangParams {
  /** Activity key; `general` when omitted. */
  activity?: string | undefined;
  /** Required with `activity: 'other'`. */
  otherText?: string | undefined;
  /** Optional birth star name from the Nakshatra catalog. */
  nakshatra?: string | undefined;
  /** Number of options, 1–10; 3 when omitted. */
  count?: number | undefined;
  /** Days searched from today at the location, 1–90; 30 when omitted. */
  days?: number | undefined;
}

/** An activity for a range of day summaries (a month view). */
export interface DaySummariesParams extends PanchangParams {
  activity?: string | undefined;
  /** Required with `activity: 'other'`. */
  otherText?: string | undefined;
  /** Optional birth star name from the Nakshatra catalog. */
  nakshatra?: string | undefined;
}

export interface CallOptions {
  signal?: AbortSignal | undefined;
}

export interface LocationSearchParams {
  text: string;
  country?: string | undefined;
  language?: string | undefined;
  maxRows?: number | undefined;
}

export interface ApiClientOptions extends HttpTransportOptions {
  /**
   * Decimal places sent for coordinates. Matches the backend's `Location:CoordinateDecimalPlaces` (2 ≈ 1 km), so the
   * UI never transmits more precision than the calculation uses and cache keys stay stable.
   */
  coordinateDecimals?: number | false;
  /** Endpoint paths from runtime configuration; missing entries use the defaults from the OpenAPI document. */
  endpoints?: Partial<ApiEndpoints> | undefined;
}

export type ApiClient = ReturnType<typeof createApiClient>;

/**
 * Typed endpoints of the MyVedicDay API. Requests attach the signed-in user's access token.
 * Only today's Panchang and location resolve allow anonymous requests; all other endpoints require a token.
 * `baseUrl` includes the API version prefix, e.g. `https://api.example.com/api/v1`;
 * endpoint paths come from configuration (see ./endpoints.ts). UI code reaches the backend only through this client.
 */
export function createApiClient(options: ApiClientOptions) {
  const transport: HttpTransport = createHttpTransport(options);
  const decimals = options.coordinateDecimals ?? 2;
  const endpoints = resolveEndpoints(options.endpoints);
  const path = (name: ApiEndpointName, values?: Record<string, string | number>) =>
    expandEndpoint(endpoints[name], values);
  const sections = createSectionBundle(transport, (profileId) => path('kundaliSections', { profileId }));

  const panchangQuery = ({ location, tradition, language }: PanchangParams): Record<string, QueryValue> => ({
    ...locationQuery(location, decimals),
    tradition,
    language,
  });

  const goodTimesQuery = (params: GoodTimesParams): Record<string, QueryValue> => ({
    ...panchangQuery(params),
    date: params.date,
    activity: params.activity,
    otherText: otherTextFor(params.activity, params.otherText),
    nakshatra: params.nakshatra?.trim() || undefined,
  });

  const otherTextFor = (activity: string | undefined, otherText: string | undefined) =>
    activity === 'other' ? otherText?.trim() : undefined;

  const getPanchang = (
    operation: string,
    requestPath: string,
    params: PanchangParams,
    call?: CallOptions,
    extra?: Record<string, QueryValue>,
  ) =>
    transport.request({
      operation,
      path: requestPath,
      query: { ...panchangQuery(params), ...extra },
      schema: panchangResponseSchema,
      signal: call?.signal,
      auth: 'required',
    });

  return {
    panchang: {
      today: (params: PanchangParams, call?: CallOptions) =>
        getPanchang('panchang.today', path('panchangToday'), params, call),
      tomorrow: (params: PanchangParams, call?: CallOptions) =>
        getPanchang('panchang.tomorrow', path('panchangTomorrow'), params, call),
      tenDays: (params: PanchangParams, call?: CallOptions) =>
        getPanchang('panchang.tenDays', path('panchangTenDays'), params, call),
      /** One local date, `yyyy-MM-dd`. */
      date: (date: string, params: PanchangParams, call?: CallOptions) =>
        getPanchang('panchang.date', path('panchangDate', { date }), params, call),
      /** `days` consecutive dates (1–366) from `start` (`yyyy-MM-dd`). */
      range: (start: string, days: number, params: PanchangParams, call?: CallOptions) =>
        getPanchang('panchang.range', path('panchangRange'), params, call, { start, days }),
      month: (year: number, month: number, params: PanchangParams, call?: CallOptions) =>
        getPanchang('panchang.month', path('panchangMonth', { year, month }), params, call),
      year: (year: number, params: PanchangParams, call?: CallOptions) =>
        getPanchang('panchang.year', path('panchangYear', { year }), params, call),
      traditions: (language?: string, call?: CallOptions) =>
        transport.request({
          operation: 'panchang.traditions',
          path: path('panchangTraditions'),
          query: { language },
          schema: panchangTraditionsResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Glossary for a tradition (regional period names) in a language. */
      glossary: (
        params: { tradition?: string | undefined; language?: string | undefined } = {},
        call?: CallOptions,
      ) =>
        transport.request({
          operation: 'panchang.glossary',
          path: path('glossary'),
          query: { tradition: params.tradition, language: params.language },
          schema: glossaryResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
    },
    locations: {
      countries: (call?: CallOptions) =>
        transport.request({
          operation: 'locations.countries',
          path: path('locationsCountries'),
          schema: geographyOptionsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      regions: (country: string, call?: CallOptions) =>
        transport.request({
          operation: 'locations.regions',
          path: path('locationsRegions'),
          query: { country },
          schema: geographyOptionsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      addressCities: (
        text: string,
        country: string | undefined,
        region: string | undefined,
        call?: CallOptions,
      ) =>
        transport.request({
          operation: 'locations.addressCities',
          path: path('locationsAddressCities'),
          query: { text, country, region },
          schema: locationSearchResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      search: (params: LocationSearchParams, call?: CallOptions) =>
        transport.request({
          operation: 'locations.search',
          path: path('locationsSearch'),
          query: { ...params },
          schema: locationSearchResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      postal: (params: LocationSearchParams, call?: CallOptions) =>
        transport.request({
          operation: 'locations.postal',
          path: path('locationsPostal'),
          query: { ...params },
          schema: locationSearchResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      reverse: (latitude: number, longitude: number, language?: string, call?: CallOptions) =>
        transport.request({
          operation: 'locations.reverse',
          path: path('locationsReverse'),
          query: { latitude, longitude, language },
          schema: locationReverseResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      timezone: (latitude: number, longitude: number, call?: CallOptions) =>
        transport.request({
          operation: 'locations.timezone',
          path: path('locationsTimezone'),
          query: { latitude, longitude },
          schema: locationTimezoneResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      resolve: (location: LocationParams, call?: CallOptions) =>
        transport.request({
          operation: 'locations.resolve',
          path: path('locationsResolve'),
          query: locationQuery(location, decimals),
          schema: locationSchema,
          signal: call?.signal,
          auth: 'required',
        }),
    },
    festivals: {
      /** Festivals and observances from the location's today for `days` days (backend default 30). */
      upcoming: (params: PanchangParams & { days?: number | undefined }, call?: CallOptions) =>
        transport.request({
          operation: 'festivals.upcoming',
          path: path('festivalsUpcoming'),
          query: { ...panchangQuery(params), days: params.days },
          schema: festivalsResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
    },
    muhurta: {
      nakshatras: (call?: CallOptions) =>
        transport.request({
          operation: 'muhurta.nakshatras',
          path: path('muhurtaNakshatras'),
          schema: muhurtaNakshatrasResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** The activity cards for "What are you planning?", in display order. */
      activities: (
        params: { tradition?: string | undefined; language?: string | undefined } = {},
        call?: CallOptions,
      ) =>
        transport.request({
          operation: 'muhurta.activities',
          path: path('muhurtaActivities'),
          query: { tradition: params.tradition, language: params.language },
          schema: muhurtaActivitiesResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** One day evaluated for an activity. Statuses and Good Times are authoritative: render them as given. */
      goodTimes: (params: GoodTimesParams, call?: CallOptions) =>
        transport.request({
          operation: 'muhurta.goodTimes',
          path: path('muhurtaGoodTimes'),
          query: goodTimesQuery(params),
          schema: goodTimesResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** "Why this time?" narrative for the same evaluation (AI when enabled and valid, else template). */
      explanation: (params: GoodTimesParams, call?: CallOptions) =>
        transport.request({
          operation: 'muhurta.explanation',
          resend: false,
          path: path('muhurtaExplanation'),
          query: goodTimesQuery(params),
          schema: goodTimeExplanationResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Day status per date (calendar tiles); `days` 1–366 from `start`. */
      daySummaries: (start: string, days: number, params: DaySummariesParams, call?: CallOptions) =>
        transport.request({
          operation: 'muhurta.daySummaries',
          path: path('muhurtaDaySummaries'),
          query: {
            ...panchangQuery(params),
            start,
            days,
            activity: params.activity,
            otherText: otherTextFor(params.activity, params.otherText),
            nakshatra: params.nakshatra?.trim() || undefined,
          },
          schema: daySummariesResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** The next best Good Times (one per day, best first). Only Good Times: render them as given. */
      bestGoodTimes: (params: BestGoodTimesParams, call?: CallOptions) =>
        transport.request({
          operation: 'muhurta.bestGoodTimes',
          path: path('muhurtaBestGoodTimes'),
          query: {
            ...panchangQuery(params),
            activity: params.activity,
            otherText: otherTextFor(params.activity, params.otherText),
            nakshatra: params.nakshatra?.trim() || undefined,
            count: params.count,
            days: params.days,
          },
          schema: bestGoodTimesResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
    },
    auth: {
      profile: (call?: CallOptions) =>
        transport.request({
          operation: 'auth.profile',
          path: path('authProfile'),
          schema: userProfileSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      updateProfile: (request: ProfileUpdate, call?: CallOptions) =>
        transport.request({
          operation: 'auth.updateProfile',
          method: 'PATCH',
          path: path('authProfile'),
          body: request,
          schema: userProfileSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      retryProfileSync: (call?: CallOptions) =>
        transport.request({
          operation: 'auth.profileSync',
          method: 'POST',
          path: path('authProfileSync'),
          body: {},
          schema: userProfileSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * Completes sign-in: registers the account if necessary, records the session's login once and returns the user's
       * ID, display name, email and names. Call it once per session (the session audit does); there is no separate
       * user-info request.
       */
      login: (call?: CallOptions) =>
        transport.request({
          operation: 'auth.login',
          method: 'POST',
          path: path('authLogin'),
          // The backend reads no body, but the API gateway rejects a POST without a Content-Type (415), so send `{}`.
          body: {},
          schema: userInfoSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Records logout before the current account's token is discarded. */
      logout: (call?: CallOptions) =>
        transport.request({
          operation: 'auth.logout',
          method: 'POST',
          path: path('authLogout'),
          body: {},
          schema: z.unknown(),
          signal: call?.signal,
          auth: 'required',
        }),
    },
    contact: {
      // Contact operations remain separate from authenticated preference operations.
      /** Sends the Contact Us form. The access token is attached when the visitor is signed in. */
      submit: (request: ContactRequest, call?: CallOptions) =>
        transport.request({
          operation: 'contact.submit',
          method: 'POST',
          path: path('contactSubmit'),
          body: {
            email: request.email,
            reason: request.reason,
            phoneNumber: request.phoneNumber || null,
            subject: request.subject?.trim() || request.reason,
            message: request.message,
            type:
              request.reason === 'feedback'
                ? 'Feedback'
                : request.reason === 'technical'
                  ? 'ReportIssue'
                  : 'ContactUs',
          },
          schema: contactResponseSchema,
          signal: call?.signal,
          timeoutMs: 45000,
          auth: 'optional',
        }),
    },
    traditions: {
      list: (language?: string, call?: CallOptions) =>
        transport.request({
          operation: 'traditions.list',
          path: path('traditions'),
          query: { language },
          schema: traditionsResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
    },
    settings: {
      get: (call?: CallOptions) =>
        transport.request({
          operation: 'settings.get',
          path: path('userSettings'),
          schema: userSettingsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      save: (request: SaveSettings, call?: CallOptions) =>
        transport.request({
          operation: 'settings.save',
          method: 'PUT',
          path: path('userSettings'),
          body: request,
          schema: userSettingsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      locations: (call?: CallOptions) =>
        transport.request({
          operation: 'settings.locations',
          path: path('savedLocations'),
          schema: z.array(savedLocationSchema),
          signal: call?.signal,
          auth: 'required',
        }),
      addLocation: (request: AddSavedLocation, call?: CallOptions) =>
        transport.request({
          operation: 'settings.addLocation',
          method: 'POST',
          path: path('savedLocations'),
          body: request,
          schema: savedLocationSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      deleteLocation: (locationId: string, call?: CallOptions) =>
        transport.request({
          operation: 'settings.deleteLocation',
          method: 'DELETE',
          path: path('savedLocation', { locationId }),
          schema: userSettingsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
    },
    /**
     * Vedic Profiles: the caller's own profiles only. A foreign or missing id is a 404, deliberately indistinguishable
     * from "not found". Replace requires the revision the client last saw; a stale one surfaces as ApiError kind
     * 'conflict' (409) and must not be retried without re-reading.
     */
    /**
     * KUN-05: the computed overview for one owned Astro Profile. Read-only, and the ONLY source of the values shown -
     * the UI never recomputes them. A foreign or missing profile id is a 404, deliberately indistinguishable from
     * "not found"; 503 means the calculation engine was unavailable, which the overview renders as an explained
     * unavailable state rather than an error page.
     */
    kundali: {
      overview: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliOverview>({
          profileId,
          section: 'overview',
          operation: 'kundali.overview',
          path: path('kundaliOverview', { profileId }),
          schema: kundaliOverviewSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-08: planetary detail for one owned Astro Profile. Read-only, and the only source of the facts shown. 404 is
       * a foreign or missing profile; 409 is a stale input revision, which must not be presented as current; 503 is the
       * calculation engine being unavailable, which the UI turns into explained unavailable cells, not an error page.
       */
      /**
       * KUN-15: the Ashtakoota comparison of two owned profiles.
       *
       * Ownership is enforced by the API with a 404 for a profile the caller does not own - deliberately identical to a
       * missing one, so this call cannot be used to probe for another account's profiles. The UI must render that 404 as
       * "not found" and never as a distinguishable "forbidden". A 400 means the same profile was named twice; a 409
       * means a stored comparison is behind a current revision and must not be shown as current. `bride` names which of
       * the two profiles is the bride (the other is the groom); a value that is neither profile is a 400.
       */
      comparison: (profileA: string, profileB: string, bride: string | null, call?: CallOptions) =>
        transport.request<KundaliAshtakootaComparison>({
          operation: 'kundali.comparison',
          path: path('kundaliComparison', { profileA, profileB }),
          // Varna and Vashya are scored bride-to-groom; without `bride` the API reports them as not evaluated.
          ...(bride === null ? {} : { query: { bride } }),
          schema: kundaliAshtakootaComparisonSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      planets: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliPlanets>({
          profileId,
          section: 'planets',
          operation: 'kundali.planets',
          path: path('kundaliPlanets', { profileId }),
          schema: kundaliPlanetsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-07: one divisional chart. `divisions` is the number of the varga (1 for the Rashi chart, 9 for Navamsa).
       * A division the API has no rule for is a 400, never a nearest approximation. When the response's precision is
       * not `computed` the UI draws no chart at all (see `isChartDrawable`).
       */
      /** Gochar at `at` (the server's now when omitted; the response echoes the instant used). */
      gochar: (profileId: string, at: string | undefined, call?: CallOptions) =>
        sections.request<KundaliGochar>({
          profileId,
          section: at === undefined ? 'gochar' : undefined,
          operation: 'kundali.gochar',
          path: path('kundaliGochar', { profileId }),
          query: { at },
          schema: kundaliGocharSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      chart: (profileId: string, divisions: number, call?: CallOptions) =>
        sections.request<DivisionalChartResponse>({
          profileId,
          section: `charts:${divisions}`,
          operation: 'kundali.chart',
          path: path('kundaliCharts', { profileId }),
          query: { divisional: String(divisions) },
          schema: divisionalChartResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * Shodashvarga: every varga in one response, each in the single-chart shape with its own precision, so a
       * provisional division (D60) is flagged on its own chart rather than on the whole set.
       */
      vargas: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliVargas>({
          profileId,
          section: 'vargas',
          operation: 'kundali.vargas',
          path: path('kundaliVargas', { profileId }),
          schema: kundaliVargasSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Bhava (Chalit): twelve bhavas with sandhi and madhya in the server's named house frame, and drishti on each madhya. */
      bhavas: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliBhavas>({
          profileId,
          section: 'bhavas',
          operation: 'kundali.bhavas',
          path: path('kundaliBhavas', { profileId }),
          schema: kundaliBhavasSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-09: the dasha timeline for one owned Astro Profile.
       *
       * `system` is always sent, so the response's own echo and the request agree and the UI never has to assume which
       * system it received. `at` is omitted deliberately when the caller wants the server's now — the server echoes the
       * instant it actually used, and inventing one client-side would silently describe a different moment. 404 is a
       * foreign or missing profile; 400 is a system the API does not know, which must not be retried into another
       * system's dates.
       */
      dashas: (
        profileId: string,
        options: { system: DashaSystem; at?: string | undefined },
        call?: CallOptions,
      ) =>
        sections.request<KundaliDashaTimeline>({
          profileId,
          section: options.at === undefined ? `dashas:${options.system}` : undefined,
          operation: 'kundali.dashas',
          path: path('kundaliDashas', { profileId }),
          query: { system: options.system, at: options.at },
          schema: kundaliDashaTimelineSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * Dasha drill-down: the sub-periods of the period named by `path` (zero-based indices, one per level; empty =
       * the top level). Loaded one level at a time when a period is opened, so no response carries a whole tree.
       */
      dashaPeriods: (
        profileId: string,
        options: { system: DashaSystem; path: readonly number[] },
        call?: CallOptions,
      ) =>
        transport.request<KundaliDashaPeriods>({
          operation: 'kundali.dashaPeriods',
          path: path('kundaliDashaPeriods', { profileId }),
          query: { system: options.system, path: options.path.join('.') || undefined },
          schema: kundaliDashaPeriodsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-10: yoga and dosha assessments. The schema rejects an assessment whose status and conditions disagree, so a
       * malformed verdict surfaces as an ApiError instead of a row claiming a definite answer it cannot explain.
       */
      /**
       * KUN-14: Varshaphal (annual chart). The engine has no Varshaphal, so the day-one response is a capability gap
       * with a reason; the schema rejects any payload that pairs a gap with a chart, so a fabricated annual chart cannot
       * reach the renderer even if a server sent one.
       */
      varshaphal: (profileId: string, call?: CallOptions) =>
        sections.request<VarshaphalResponse>({
          profileId,
          section: 'varshaphal',
          operation: 'kundali.varshaphal',
          path: path('kundaliVarshaphal', { profileId }),
          schema: varshaphalResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      yogas: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliYogas>({
          profileId,
          section: 'yogas',
          operation: 'kundali.yogas',
          path: path('kundaliYogas', { profileId }),
          schema: kundaliYogasSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-11: Ashtakavarga. Reconciliation is enforced by the schema: bindus that do not add up are rejected rather
       * than charted, since a chart of inconsistent numbers is a wrong answer, not a rendering problem.
       */
      /** KP natal chart. The schema rejects a computed chart missing a cusp, a planet or a significator row. */
      kp: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliKp>({
          profileId,
          section: 'kp',
          operation: 'kundali.kp',
          path: path('kundaliKp', { profileId }),
          schema: kundaliKpSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Jaimini points. The schema rejects a computed section missing a karaka, a pada or a chart. */
      jaimini: (profileId: string, scheme: KarakaScheme, call?: CallOptions) =>
        sections.request<KundaliJaimini>({
          profileId,
          section: `jaimini:${scheme}`,
          operation: 'kundali.jaimini',
          path: path('kundaliJaimini', { profileId }),
          query: { scheme },
          schema: kundaliJaiminiSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Upagrahas. Gulika and Mandi may be absent, but only with the reason. */
      upagrahas: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliUpagrahas>({
          profileId,
          section: 'upagrahas',
          operation: 'kundali.upagrahas',
          path: path('kundaliUpagrahas', { profileId }),
          schema: kundaliUpagrahasSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** KP ruling planets at `at` (server now when omitted) for the given place. */
      kpRulingPlanets: (
        options: { latitude: number; longitude: number; timezoneId: string; at?: string | undefined },
        call?: CallOptions,
      ) =>
        transport.request<KundaliKpRulingPlanets>({
          operation: 'kundali.kpRulingPlanets',
          path: path('kundaliKpRulingPlanets'),
          query: {
            latitude: options.latitude,
            longitude: options.longitude,
            tz: options.timezoneId,
            at: options.at,
          },
          schema: kundaliKpRulingPlanetsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      ashtakavarga: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliAshtakavarga>({
          profileId,
          section: 'ashtakavarga',
          operation: 'kundali.ashtakavarga',
          path: path('kundaliAshtakavarga', { profileId }),
          schema: kundaliAshtakavargaSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-12: Shadbala and Bhava Bala. The schema rejects a total that claims completeness while a classical
       * component is missing, so a silently-partial Shadbala cannot reach the UI as a complete reading.
       */
      bala: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliBala>({
          profileId,
          section: 'bala',
          operation: 'kundali.bala',
          path: path('kundaliBala', { profileId }),
          schema: kundaliBalaSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-20: the published capability boundary. Account-independent reference data — the endpoint takes no profile
       * and the response is identical for every caller, so the cache key deliberately omits user and profile.
       */
      capabilities: (call?: CallOptions) =>
        transport.request<KundaliCapabilities>({
          operation: 'kundali.capabilities',
          path: path('kundaliCapabilities'),
          schema: kundaliCapabilitiesSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-13: dated transits, Sade Sati and nullable graha positions. The schema preserves nulls, so an unevaluated
       * graha stays absent instead of arriving as a fabricated zero.
       */
      transits: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliTransitsSection>({
          profileId,
          section: 'transits',
          operation: 'kundali.transits',
          path: path('kundaliTransits', { profileId }),
          schema: kundaliTransitsSectionSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-16: optional traditional remedies, each bound to finding code and that finding's status.
       *
       * The schema keeps `findingStatus` as the raw wire string rather than coercing it, so an unreadable status stays
       * unreadable here and cannot be promoted to `evaluated` by the transport layer. The render rule lives in
       * `remediesThatMayRender`.
       */
      remedies: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliRemediesSection>({
          profileId,
          section: 'remedies',
          operation: 'kundali.remedies',
          path: path('kundaliRemedies', { profileId }),
          schema: kundaliRemediesSectionSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Birth data, the Panchang at birth and the astronomical constants. */
      basicDetails: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliBasicDetails>({
          profileId,
          section: 'basic-details',
          operation: 'kundali.basicDetails',
          path: path('kundaliBasicDetails', { profileId }),
          schema: kundaliBasicDetailsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** The Avakhada chakra. Attributes with no cited source arrive in `unsupported`, never as blank cells. */
      avakhada: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliAvakhada>({
          profileId,
          section: 'avakhada',
          operation: 'kundali.avakhada',
          path: path('kundaliAvakhada', { profileId }),
          schema: kundaliAvakhadaSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Natural, temporal and five-fold friendship among the seven grahas. */
      friendship: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliFriendship>({
          profileId,
          section: 'friendship',
          operation: 'kundali.friendship',
          path: path('kundaliFriendship', { profileId }),
          schema: kundaliFriendshipSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Jaimini Chara karakas under a scheme, and the Sthira karakas. */
      karakas: (profileId: string, scheme: KarakaScheme, call?: CallOptions) =>
        sections.request<KundaliKarakas>({
          profileId,
          section: `karakas:${scheme}`,
          operation: 'kundali.karakas',
          path: path('kundaliKarakas', { profileId }),
          query: { scheme },
          schema: kundaliKarakasSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** Baladi, Jagradadi and Deeptadi avasthas of the seven grahas. */
      avasthas: (profileId: string, call?: CallOptions) =>
        sections.request<KundaliAvasthas>({
          profileId,
          section: 'avasthas',
          operation: 'kundali.avasthas',
          path: path('kundaliAvasthas', { profileId }),
          schema: kundaliAvasthasSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** KUN-13: read the profile's alert subscriptions. An empty list is a real answer. */
      alerts: (profileId: string, call?: CallOptions) =>
        transport.request<KundaliAlerts>({
          operation: 'kundali.alerts',
          path: path('kundaliAlerts', { profileId }),
          schema: kundaliAlertsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-14: interpretations with ONE domain narrated. Every other domain comes back `not-evaluated`/`not-requested`,
       * so a page reads each domain with its own call (and renders each as it arrives).
       */
      interpretations: (profileId: string, domain: InterpretationDomain, call?: CallOptions) =>
        transport.request<KundaliInterpretations>({
          operation: 'kundali.interpretations',
          resend: false,
          path: path('kundaliInterpretations', { profileId }),
          query: { domain },
          schema: kundaliInterpretationsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /** KUN-17: request a report. Answered 202 with the report state (generation runs inline, so usually settled). */
      createReport: (profileId: string, request: ReportRequest, call?: CallOptions) =>
        transport.request<ReportResponse>({
          operation: 'kundali.createReport',
          method: 'POST',
          path: path('kundaliReports', { profileId }),
          body: request,
          schema: reportResponseSchema,
          signal: call?.signal,
          auth: 'required',
          // Rendering a detailed report reads every section; allow it longer than a section read.
          timeoutMs: 60_000,
        }),
      /** KUN-17: read a report. Each read of a ready report issues a fresh download lease. */
      report: (profileId: string, reportId: string, call?: CallOptions) =>
        transport.request<ReportResponse>({
          operation: 'kundali.report',
          path: path('kundaliReport', { profileId, reportId }),
          schema: reportResponseSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      /**
       * KUN-17: download a ready report's PDF, authenticated. The lease is taken from the report's own `downloadUrl`
       * (the server checks exactly what it issued); a report without one is refused here rather than sent to a 400.
       * An expired lease surfaces as an ApiError with status 410 - read the report again for a fresh one.
       */
      downloadReport: (
        report: Pick<ReportResponse, 'profileId' | 'reportId' | 'downloadUrl'>,
        call?: CallOptions,
      ) => {
        const expires = report.downloadUrl === null ? null : reportDownloadLease(report.downloadUrl);
        if (expires === null || !transport.download) {
          return Promise.reject(new ApiError({ kind: 'notFound' }));
        }
        return transport.download({
          operation: 'kundali.downloadReport',
          path: path('kundaliReportDownload', { profileId: report.profileId, reportId: report.reportId }),
          query: { expires },
          accept: 'application/pdf',
          signal: call?.signal,
          auth: 'required',
          timeoutMs: 60_000,
        });
      },
      /** KUN-13: replace this profile's subscriptions. The response is the new state, not an acknowledgement. */
      replaceAlerts: (profileId: string, request: KundaliAlertSubscriptionRequest, call?: CallOptions) =>
        transport.request<KundaliAlerts>({
          operation: 'kundali.replaceAlerts',
          method: 'PUT',
          path: path('kundaliAlerts', { profileId }),
          body: request,
          schema: kundaliAlertsSchema,
          signal: call?.signal,
          auth: 'required',
        }),
    },
    vedicProfiles: {
      list: (call?: CallOptions) =>
        transport.request<VedicProfileSummary[]>({
          operation: 'vedicProfiles.list',
          path: path('vedicProfiles'),
          schema: z.array(vedicProfileSummarySchema),
          signal: call?.signal,
          auth: 'required',
        }),
      get: (id: string, call?: CallOptions) =>
        transport.request<VedicProfile>({
          operation: 'vedicProfiles.get',
          path: path('vedicProfile', { id }),
          schema: vedicProfileSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      create: (request: VedicProfileRequest, call?: CallOptions) =>
        transport.request<VedicProfile>({
          operation: 'vedicProfiles.create',
          method: 'POST',
          path: path('vedicProfiles'),
          body: request,
          schema: vedicProfileSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      replace: (id: string, request: ReplaceVedicProfileRequest, call?: CallOptions) =>
        transport.request<VedicProfile>({
          operation: 'vedicProfiles.replace',
          method: 'PUT',
          path: path('vedicProfile', { id }),
          body: request,
          schema: vedicProfileSchema,
          signal: call?.signal,
          auth: 'required',
        }),
      // 204 No Content: the transport yields undefined, so this resolves to undefined rather than a parsed body.
      remove: (id: string, call?: CallOptions) =>
        transport.request<undefined>({
          operation: 'vedicProfiles.remove',
          method: 'DELETE',
          path: path('vedicProfile', { id }),
          schema: z.undefined(),
          signal: call?.signal,
          auth: 'required',
        }),
    },
  };
}

/** Merges configured paths over the defaults, rejecting unsafe or malformed templates. */
export function resolveEndpoints(overrides: Partial<ApiEndpoints> = {}): ApiEndpoints {
  const merged: ApiEndpoints = { ...defaultApiEndpoints, ...overrides };
  for (const name of Object.keys(merged) as ApiEndpointName[]) {
    const problem = validateEndpointTemplate(name, merged[name]);
    if (problem) throw new Error(`Invalid endpoint "${name}": ${problem}`);
  }
  return merged;
}

export function roundCoordinate(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Query parameter names follow the OpenAPI document (`timeZone`, not `timezone`). */
function locationQuery(location: LocationParams, decimals: number | false): Record<string, QueryValue> {
  return {
    place: location.place?.trim(),
    latitude:
      location.latitude === undefined || decimals === false
        ? location.latitude
        : roundCoordinate(location.latitude, decimals),
    longitude:
      location.longitude === undefined || decimals === false
        ? location.longitude
        : roundCoordinate(location.longitude, decimals),
    timeZone: location.timeZone,
  };
}
