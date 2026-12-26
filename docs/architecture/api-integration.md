# API integration

```text
UI component → feature hook (useQuery) → ApiClient endpoint → HttpTransport → MyVedicDay API
                                            ▲ Zod contract validation ▲ error normalization
```

## Base URL and endpoint configuration

- `apiBaseUrl` **includes the API version**, e.g. `http://localhost:5275/api/v1` (development) or
  `https://api.myvedicstar.example/api/v1`. Moving to a new API version is a configuration change.
- Endpoint paths are **configuration, not code**: `endpoints` in `config.json`. Any subset may be given; missing ones use the defaults in
  `packages/api-client/src/endpoints.ts`, which mirror the backend OpenAPI document (`/openapi/v1.json`).
- Paths are validated at startup: relative to `apiBaseUrl` only (no scheme, no `//`, no `.`/`..` segments — configuration
  can never send requests to another host), exactly the required `{placeholders}`, and unknown names are rejected.

| Config name          | Default path                     | OpenAPI operation                     |
| -------------------- | -------------------------------- | ------------------------------------- |
| `traditions`         | `/traditions`                    | GetTraditions                         |
| `glossary`           | `/panchang/glossary`             | GetGlossary (`tradition`, `language`) |
| `panchangTraditions` | `/panchang/traditions`           | GetPanchangTraditions                 |
| `panchangToday`      | `/panchang/today`                | GetPanchangToday                      |
| `panchangTomorrow`   | `/panchang/tomorrow`             | GetPanchangTomorrow                   |
| `panchangTenDays`    | `/panchang/ten-days`             | GetPanchangTenDays                    |
| `panchangRange`      | `/panchang/range`                | GetPanchangRange (`start`, `days`)    |
| `panchangMonth`      | `/panchang/month/{year}/{month}` | GetPanchangMonth                      |
| `panchangYear`       | `/panchang/year/{year}`          | GetPanchangYear                       |
| `panchangDate`       | `/panchang/{date}`               | GetPanchangForDate                    |
| `locationsResolve`   | `/locations/resolve`             | ResolveLocation                       |

Location query parameters follow the OpenAPI names: `place`, `latitude`, `longitude`, `timeZone`.

Environment configs: `apps/web/public/config.json` (local, `npm run dev:local -w @myvedicstar/web`),
`infrastructure/web/config/config.development.json` (served by `npm run web:dev`), and production
`infrastructure/web/static-web-apps/environments/production.env` (rendered into `/config.json` at deploy time).

## Endpoints (`@myvedicstar/api-client` → backend `api/v1`)

| Client method                                                         | Backend                                           |
| --------------------------------------------------------------------- | ------------------------------------------------- |
| `panchang.today / tomorrow / tenDays(params)`                         | `GET /panchang/today · /tomorrow · /ten-days`     |
| `panchang.date(date, params)`                                         | `GET /panchang/{yyyy-MM-dd}`                      |
| `panchang.range(start, days, params)`                                 | `GET /panchang/range?start=&days=`                |
| `panchang.month(year, month, params)` · `panchang.year(year, params)` | `GET /panchang/month/{y}/{m}` · `/year/{y}`       |
| `panchang.traditions(language)` · `panchang.glossary(language)`       | `GET /panchang/traditions` · `/panchang/glossary` |
| `locations.resolve(location)`                                         | `GET /locations/resolve`                          |
| `traditions.list(language)`                                           | `GET /traditions`                                 |

`params = { location: { place? | latitude+longitude, timeZone? }, tradition?, language? }`.
Coordinates are rounded to 2 decimals (the backend's `Location:CoordinateDecimalPlaces`) before sending — no more
precision than the calculation uses.

## Transport responsibilities (centralized)

| Concern          | Behaviour                                                                                                                                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base URL         | From runtime config; trailing slashes normalized                                                                                                                                                                                                     |
| Headers          | `Accept: application/json`, `X-Correlation-ID` (backend echoes/uses it), `Authorization: Bearer` only for `auth: 'optional' / 'required'` requests                                                                                                   |
| Credentials      | `credentials: 'omit'` (bearer tokens, no cookies); `redirect: 'error'`                                                                                                                                                                               |
| Timeout          | Default 15 s (configurable); timeout vs. caller cancellation distinguished                                                                                                                                                                           |
| Cancellation     | Caller `AbortSignal` (TanStack Query passes one) linked without `AbortSignal.any` (not on every runtime)                                                                                                                                             |
| Stuck reads      | A GET without an answer after 4 s is sent once more and the first good answer wins; not for reads with their own timeout or `resend: false`                                                                                                          |
| Browser cache    | Off (`cache: 'no-store'`) for the second send and for requests that are never resent: Chrome holds a request back for 20 s while another one for the same address is stuck. On for the first send, because turning it off repeats the CORS preflight |
| Kundali sections | Sections asked for in the same moment go out as one `GET /kundali/{id}/sections?include=…` (`section-bundle.ts`); a missing one is requested alone                                                                                                   |
| Response parsing | JSON → Zod schema; contract mismatch → `ApiError(kind: 'unknown')`, never rendered                                                                                                                                                                   |
| Errors           | RFC 7807 Problem Details → `ApiError` with `kind`, `status`, `correlationId`, `fieldErrors`; 422 `detail` kept (consumer-facing by backend design); all other server text dropped                                                                    |
| 401              | `onUnauthorized` hook (auth client refresh/sign-in, Phase 2)                                                                                                                                                                                         |
| Retry            | Not in the transport. `shouldRetryQuery`/`retryDelayMs` used by TanStack Query for reads only                                                                                                                                                        |
| Telemetry        | `onRequestComplete` → operation name, status, duration, outcome, correlation ID. No URL, query string, headers or body                                                                                                                               |

## Error kinds → UI

| `kind`           | From                            | Message key                             | Retry offered |
| ---------------- | ------------------------------- | --------------------------------------- | ------------- |
| `validation`     | 400, 422                        | `errors.validation` (or field messages) | no            |
| `authentication` | 401 / missing token             | `errors.authentication`                 | no (sign in)  |
| `authorization`  | 403                             | `errors.authorization`                  | no            |
| `notFound`       | 404                             | `errors.notFound`                       | no            |
| `rateLimit`      | 429                             | `errors.rateLimit`                      | yes           |
| `network`        | fetch failure / offline         | `errors.network`                        | yes           |
| `timeout`        | client timeout, 408             | `errors.timeout`                        | yes           |
| `server`         | 5xx                             | `errors.server`                         | yes           |
| `cancelled`      | caller aborted                  | — (not shown)                           | —             |
| `unknown`        | contract mismatch, invalid JSON | `errors.unknown`                        | yes           |

## Contracts

`@myvedicstar/contracts` mirrors `MyVedicDay.Api/Contracts/**`. Enumerations the backend may extend
(`classification`, `rating`, `kind`) are strings with documented `Known*` unions; unknown fields are stripped. Fixtures
in `@myvedicstar/testing` are **captured from the running API** and validated by contract tests — refresh them when
the backend contract changes (see README).

Panchang elements optionally include `shortName` and `compactName`. Tithi abbreviations are defined in the backend
`MyVedicDay.Panchang.Data/Content/panchang-content.en.json` catalog and resolve through its normal language and
tradition fallback. The API carries these fields on each tithi in today, date, month and year responses. Mobile
Panchang calendar cells display `shortName`; desktop cells and selected-day details retain `name`. Compact forms
are also returned (P1–P15, with A15 for Amavasya). Older cached responses remain valid and use the previous label
fallback until refreshed. Deploy or restart the updated backend to serve the new fields.

## CORS

The backend allows `GET` from configured origins (`Cors:AllowedOrigins`) with any header and exposes
`X-Correlation-ID`. Each web environment's origin must be added there. Non-GET endpoints (profiles, saved locations)
will need the backend CORS policy extended.
