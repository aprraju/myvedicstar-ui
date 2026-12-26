# Web deployment — Azure Static Web Apps

Deployment automation for the My Vedic Star web SPA. Application source lives in `apps/web`; everything that knows
about Azure, URLs and identities lives here.

```text
push to main ─► Web workflow: lint · typecheck · tests · build once · validate · E2E ─► web-dist artifact
                                                                                         │
         deploy-production job (GitHub environment "production", Azure OIDC) ◄─────────┘
             validate ─► render config.json + staticwebapp.config.json ─► upload ─► smoke test
```

The bundle contains no URLs, IDs or environment names (`validate-build.ts` fails the pipeline if any appear). At
startup the app loads `/config.json`, validates it (`packages/config`) and exposes it through `useServices().config`.

## Production

| Item              | Value                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| Site              | https://ashy-forest-0c732690f.1.azurestaticapps.net                                               |
| Static Web App    | `stapp-myvedicstar-prod` · `rg-myvedicstar-prod-edge-eus2` · hub subscription (Terraform-managed) |
| API               | APIM `apim-myvedicstar-prod-xw4t` (CORS allows the site origin)                                   |
| Sign-in           | Entra External ID `myvedicstarexternal`, SPA client `828e1ce9-…` (redirect URI registered)        |
| Telemetry         | `appi-myvedicstar-prod`                                                                           |
| Settings          | [`environments/production.env`](environments/production.env) (public values, committed)           |
| Deploy identity   | App registration `myvedicstar-ui` (GitHub OIDC, environment `production`)                         |
| Deploy permission | Custom role **MyVedicStar Static Web App Deployer** on the Static Web App only                    |

The Static Web App, APIM, App Insights and Entra registrations are owned by `myvedicstar-infra` (Terraform). This
pipeline only deploys content; infrastructure changes belong in that repository.

## Settings

`environments/<environment>.env` holds the deployment target and the runtime configuration. Everything in it is
**public** (the `MVS_*` values are served to browsers). Never add secrets: unknown `MVS_*` names are rejected, the
schema is strict, connection strings with keys are refused and the bundle is scanned for secret patterns.

A non-empty GitHub variable with the same name overrides the file without a commit (e.g. `MVS_FEATURE_FLAGS`,
`MVS_TELEMETRY_SAMPLE_RATE`); the `deploy-production` job in `.github/workflows/web.yml` lists the overridable names.

| Variable                                               | Notes                                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `AZURE_STATIC_WEB_APP_NAME`, `AZURE_RESOURCE_GROUP`    | Deployment target (not sent to browsers)                                     |
| `AZURE_STATIC_WEB_APP_SUBSCRIPTION_ID`                 | Subscription of the Static Web App (hub)                                     |
| `MVS_ENVIRONMENT`, `MVS_SITE_URL`                      | `production`; the public origin (HTTPS)                                      |
| `MVS_API_BASE_URL`                                     | APIM gateway origin                                                          |
| `MVS_API_ENDPOINT_PREFIX`                              | Route prefixed to every endpoint (APIM `/<api path>/v1` + backend `/api/v1`) |
| `MVS_API_ENDPOINTS`                                    | JSON overrides for endpoints served by another API (e.g. `authLogin`)        |
| `MVS_AUTH_*`                                           | Entra External ID authority, tenant, SPA client ID, API client ID            |
| `MVS_FEATURE_FLAGS`                                    | Comma separated flags to enable                                              |
| `MVS_TELEMETRY_*`, `MVS_APPINSIGHTS_CONNECTION_STRING` | Browser telemetry; the ingestion origin is added to the CSP automatically    |

All variables: `scripts/runtime-config.ts` (`RUNTIME_CONFIG_VARIABLES`).

## GitHub configuration

Repository (or `production` environment) variables:

| Variable          | Value                                                                      |
| ----------------- | -------------------------------------------------------------------------- |
| `AZURE_CLIENT_ID` | `ffebf3da-84ff-4d18-b1f9-6d4f1470067d` (app registration `myvedicstar-ui`) |
| `AZURE_TENANT_ID` | `edebf69e-344b-4b2e-b5ab-98080c7bf8fa` (workforce tenant)                  |

No secrets are needed. Recommended: Settings → Environments → `production` → required reviewers and "Deployment
branches: main" (the environment is created automatically by the first run).

Azure side (already configured):

- Federated credential `github-myvedicstar-ui-production-ids` on `myvedicstar-ui`:
  `repo:aprraju@867910/myvedicstar-ui@1394636919:environment:production`, issuer
  `https://token.actions.githubusercontent.com`, audience `api://AzureADTokenExchange`. This repository's OIDC tokens
  use GitHub's immutable owner/repository-ID subject format (`<owner>@<owner id>/<repo>@<repo id>`), so the plain
  `repo:aprraju/myvedicstar-ui:…` form does not match (error AADSTS700213). The "Federated token details" printed by
  the Azure sign-in step show the exact subject to register.
- Role assignment: **MyVedicStar Static Web App Deployer** (`Microsoft.Web/staticSites/read`,
  `Microsoft.Web/staticSites/listSecrets/action`) on `stapp-myvedicstar-prod`. The pipeline reads the deployment
  token at deploy time; nothing long-lived is stored in GitHub.

## Deploying

- **Automatic:** every push to `main` that touches the web app runs the Web workflow; after all checks pass, the same
  artifact is deployed to production.
- **Redeploy / rollback:** Actions → **Web** → Run workflow (branch `main`) → run ID of a successful **Web** run
  (builds are kept 90 days). Checks are skipped; the build is redeployed with the current settings file.
- **Settings-only change:** edit `environments/production.env` (or set a GitHub variable override) and redeploy the
  current build as above — no rebuild.
- **From a workstation** (Git Bash, signed in with `az login`):

  ```bash
  npm ci && npm run web:build
  npm run web:deploy -- --environment production \
    --env-file infrastructure/web/static-web-apps/environments/production.env --dry-run   # validate only
  ```

  Options: `--dist <dir>`, `--dry-run`, `--skip-smoke-test`, `--skip-cors-check`.

## Public Panchang pages

`/panchang/`, `/hindu-festivals/` and `/guide/` are finished HTML files for visitors who are not signed in. They have no
script and call no API; `scripts/public-pages.ts` makes them during each deployment from
`public-pages/data.json.gz`, which holds one year of calculated values for a fixed list of cities.

- **On / off:** `PUBLIC_PAGES_DATA` in `environments/production.env`. Remove the line and deploy to switch them off.
- **Daily refresh:** the scheduled runs of the Web workflow deploy the live build again after midnight in each region, so
  "today" moves on. Nothing is rebuilt or verified again. A release whose deployment job
  failed does not count as live: the next refresh returns to the last one that succeeded. So run a rollback again until
  it is green, or disable the workflow meanwhile. A changed GitHub variable also goes live with the next refresh.
- **New data:** needed before the data ends (deployments warn 60 days ahead, scheduled runs fail 30 days
  ahead, and after the last day every web deployment stops), for a new festival year, and after a change
  to the calculation. In a checkout of `myvedicday`, in `tests/playwright-api`:

  ```bash
  npm run export:public -- --out data.json --from 2026-12-20 --days 366 --year 2027
  gzip -9 -n data.json   # then copy data.json.gz over public-pages/data.json.gz here
  ```

## Failure handling

| Failure                     | Effect                                                           | Action                                                                   |
| --------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Settings / build validation | Nothing deployed; every problem listed                           | Fix the setting or code; re-run                                          |
| Azure sign-in               | Nothing deployed                                                 | Check `AZURE_CLIENT_ID` / `AZURE_TENANT_ID` and the federated credential |
| Upload                      | Retried 3× (not for a rejected token); old release keeps serving | Re-run the job                                                           |
| Smoke test                  | New release live but unverified; job fails                       | Investigate, or roll back (above)                                        |

The smoke test checks: new release live, HTTP→HTTPS, security headers, caching, hidden source maps, deep links, APIM
CORS preflight and rejection of an unauthenticated Today GET request from the site origin, and the Entra External ID discovery document.

## Hosting behaviour (generated staticwebapp.config.json)

- HTTPS only with HSTS; CSP without `unsafe-inline`/`unsafe-eval`, `connect-src` limited to APIM, the Entra authority
  and App Insights ingestion; `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, CORP. Source of truth:
  `apps/web/security/headers.ts`.
- `/assets/*` immutable for a year; HTML revalidated; `/config.json` never cached.
- Deep links return `index.html` with 200; missing assets return real 404s; source maps are never published.
- Built-in Static Web Apps sign-in routes (`/.auth/login/*`) are closed.

Smoke HTTP requests have a 10-second timeout and up to three attempts for network failures, HTTP 429, and
HTTP 5xx responses. Other HTTP statuses and security/authentication assertions are not bypassed. GitHub Actions
uploads the verification-only `web-smoke-<run ID>` artifact and adds failed checks to error annotations. The
summary "FAILED during: Smoke test" identifies the step; the smoke log contains the actual failed assertions.
A smoke failure occurs after upload, so it does not mean Azure rejected the deployment.

## Troubleshooting API CORS

A passing OPTIONS preflight is insufficient: the actual API response must also include
`Access-Control-Allow-Origin` matching the site's origin. The smoke test checks both and requires a request
without a token to `panchang/today` to return 401. Every application endpoint requires sign-in; operational
health/readiness probes remain accessible directly to Container Apps.

If OPTIONS succeeds but GET returns 401 without that header, inspect APIM's effective CORS policy for
`/myvedicday/api/v1/panchang/today`. Include CORS headers on authentication errors. Signed-in requests must
include a valid bearer access token. API/APIM configuration belongs to the backend and `myvedicstar-infra`;
adding response headers to Static Web Apps or changing fetch to `no-cors` cannot fix it.
