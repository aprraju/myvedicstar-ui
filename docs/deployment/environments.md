# Mobile environments: development, QA and production (#240)

The EAS profile selects the environment. `apps/mobile/eas.json` sets `EXPO_PUBLIC_ENVIRONMENT` and
`EXPO_PUBLIC_API_BASE_URL`; `apps/mobile/app.config.ts` derives the app name and the bundle/package ID from them, so all
three can be installed side by side.

| Environment | Profile                        | API                                                                  | App name                | Bundle / package ID           | May be submitted to                        |
| ----------- | ------------------------------ | -------------------------------------------------------------------- | ----------------------- | ----------------------------- | ------------------------------------------ |
| Development | `development`                  | Local backend on the emulator's host                                 | My Vedic Star (local)   | `com.myvedicstar.app.local`   | nowhere                                    |
| QA          | `preview`, `preview-device`    | Repository variable `MOBILE_PREVIEW_API_BASE_URL`                    | My Vedic Star (staging) | `com.myvedicstar.app.staging` | Play internal testing, TestFlight          |
| Production  | `production`, `production-apk` | `https://apim-myvedicstar-prod-xw4t.azure-api.net/myvedicday/api/v1` | My Vedic Star           | `com.myvedicstar.app`         | every track, App Store (`production` only) |

## Rules

Enforced by `apps/mobile/scripts/prepare-release.mjs`, which has tests:

- Preview builds can only reach internal testers. Production builds run only from `main`.
- Preview builds are refused while the staging address is the `.example` placeholder in `eas.json`.
- `MOBILE_PREVIEW_API_BASE_URL` never applies to production.

Everything in `eas.json`, `app.config.ts` and `EXPO_PUBLIC_*` ships inside the app and is public. Never put secrets there.

`MOBILE_AUTH_CONFIG` turns on sign-in for preview and production builds. While it is unset, sign-in is **disabled** in
the app. The format is in [entra-setup.md](../security/entra-setup.md#5-mobile-configuration).
