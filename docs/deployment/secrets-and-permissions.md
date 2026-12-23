# Mobile CI/CD: secrets and permissions checklist (#237)

Nothing here is ever committed. A missing item fails its job with a message that names it.

## GitHub: Settings → Environments

- [ ] `mobile-production` with **Required reviewers** set, and deployment branches limited to `main`. Production runs
      fail while there is no reviewer.
- [ ] `mobile-preview` without reviewers.

## GitHub: secrets

Store them on both environments (tester submissions use `mobile-preview`), or as repository secrets. Environments are
the tighter choice: other workflows cannot read them. `MOBILE_NOTIFY_WEBHOOK` must be a repository secret.

| Done | Secret                        | Used by            | Contents and least privilege                                                          |
| ---- | ----------------------------- | ------------------ | ------------------------------------------------------------------------------------- |
| [ ]  | `EXPO_TOKEN`                  | build, submit      | Token of an Expo **robot user** with the Developer role, not a personal token         |
| [ ]  | `GOOGLE_SERVICE_ACCOUNT_JSON` | submit (Android)   | Whole JSON key file. No Google Cloud roles needed; permissions come from Play Console |
| [ ]  | `ASC_API_KEY`                 | submit, app-review | Whole contents of the `.p8` file. App Manager role                                    |
| [ ]  | `ASC_API_KEY_ID`              | submit, app-review | Key ID                                                                                |
| [ ]  | `ASC_API_ISSUER_ID`           | submit, app-review | Issuer ID (UUID)                                                                      |
| [ ]  | `MOBILE_NOTIFY_WEBHOOK`       | report             | Optional. Slack-compatible incoming webhook                                           |

## GitHub: repository variables (public values)

| Done | Variable                      | Value                                                                                                       |
| ---- | ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [ ]  | `EAS_PROJECT_ID`              | Project ID printed by `npx eas-cli init` in `apps/mobile`                                                   |
| [ ]  | `EXPO_OWNER`                  | Expo account or organization that owns the project. Required with a robot token                             |
| [ ]  | `ASC_APP_ID`                  | Numeric Apple ID of the production app                                                                      |
| [ ]  | `ASC_APP_ID_PREVIEW`          | Numeric Apple ID of the staging app, for preview builds on TestFlight                                       |
| [ ]  | `MOBILE_PREVIEW_API_BASE_URL` | Staging API including the version path                                                                      |
| [ ]  | `MOBILE_AUTH_CONFIG`          | Sign-in settings as JSON ([entra-setup.md](../security/entra-setup.md)). Needs a mobile client registration |
| [ ]  | `MOBILE_AUTO_PREVIEW`         | Optional. `true` sends a preview build to testers on every relevant push to `main`                          |

The workflows request only `contents: read` and `actions: read` from GitHub.

## Accounts and store permissions (owner)

| Done | Platform             | Needed                                                                                          |
| ---- | -------------------- | ----------------------------------------------------------------------------------------------- |
| [ ]  | Expo                 | Organization, project `myvedicstar`, robot user                                                 |
| [ ]  | Google Play Console  | Developer account and registered app; first AAB uploaded by hand                                |
| [ ]  | Google Cloud         | Service account; Google Play Android Developer API enabled                                      |
| [ ]  | Google Play, per app | For the service account: view app information, release to testing tracks, release to production |
| [ ]  | Android signing      | Upload keystore in EAS; Play App Signing accepted                                               |
| [ ]  | Apple Developer      | Active membership; Bundle IDs registered                                                        |
| [ ]  | App Store Connect    | App records; API key (App Manager)                                                              |
| [ ]  | iOS signing          | Team ID, distribution certificate and provisioning profiles in EAS                              |

Setup steps: [android.md](android.md#store-account-setup-owner-once) and [ios.md](ios.md#store-account-setup-owner-once).

## Handling

- Rotate the Expo token, Google key and Apple key when someone with access leaves, or at once if one leaks.
- Back up the upload keystore outside EAS: `npx eas-cli credentials -p android` can download it.
- `scripts/scan-secrets.mjs` fails CI on keystores, Apple key or profile files and token literals under `apps/mobile`.

## Dependency advisory allowlist (#233)

`apps/mobile/security-allowlist.json` lists the known high and critical advisories in the mobile production dependencies
that need an Expo SDK upgrade, each with a reason, owner and review date. Any other high or critical advisory fails CI
until it is fixed or added there with a reason.
