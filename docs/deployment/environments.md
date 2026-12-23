# Mobile environments — dev, QA and production (#240)

The environment is selected by the EAS profile. `apps/mobile/eas.json` sets `EXPO_PUBLIC_ENVIRONMENT` and
`EXPO_PUBLIC_API_BASE_URL` per profile; `apps/mobile/app.config.ts` derives the app name and the bundle/package id
suffix from `EXPO_PUBLIC_ENVIRONMENT`.

| Environment | Profile       | `EXPO_PUBLIC_ENVIRONMENT` | API base URL                                                         | App name                | Bundle / package id           | EAS channel  | Store target                                  |
| ----------- | ------------- | ------------------------- | -------------------------------------------------------------------- | ----------------------- | ----------------------------- | ------------ | --------------------------------------------- |
| dev         | `development` | `local`                   | localhost / emulator (`EXPO_PUBLIC_API_BASE_URL` override)           | My Vedic Star (local)   | `com.myvedicstar.app.local`   | none         | none (local builds)                           |
| QA          | `preview`     | `staging`                 | `https://api.staging.myvedicstar.example/api/v1`                     | My Vedic Star (staging) | `com.myvedicstar.app.staging` | `staging`    | Play internal / TestFlight (internal testing) |
| production  | `production`  | `production`              | `https://apim-myvedicstar-prod-xw4t.azure-api.net/myvedicday/api/v1` | My Vedic Star           | `com.myvedicstar.app`         | `production` | Play production (gated) / App Store (gated)   |

## Rules

- Each environment has a distinct profile, channel and bundle/package id; the production profile points only at the
  production API.
- A build for one environment cannot write to another environment's store track: the submit job passes the track as a
  workflow input, and production tracks (Play `production`, App Store production) run in the `mobile-production`
  GitHub environment with required reviewer (see #236). Preview builds use the `staging` bundle id and never consume
  `mobile-production`.
- Configuration is read from repo config (`eas.json`, `app.config.ts`, workflow inputs); no secrets are committed and
  `EXPO_PUBLIC_*` values are public by definition.
- The Android package id and iOS bundle id must be registered in the stores per environment before a submission can
  succeed; see the store setup sections in `android.md` and `ios.md`.
