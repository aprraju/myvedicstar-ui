# Mobile CI/CD — Secrets and permissions checklist (#237)

No credential, key, certificate or provisioning profile is ever committed. The workflow references each secret by
name only; a missing secret fails the job with a message naming the missing key.

## Credentials

| Credential                                          | Consumer job                                                          | GitHub secret / store                      | Least privilege                                                                  |
| --------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------- |
| Expo access token                                   | verify (export), android-build, ios-build, android-submit, ios-submit | `EXPO_TOKEN`                               | Expo account token scoped to this project; CI/CD only; rotate on staff change    |
| Google Play service account JSON                    | android-submit                                                        | `GOOGLE_SERVICE_ACCOUNT_JSON`              | Play Developer API release-upload role; access limited to this app               |
| Android upload keystore                             | EAS signing (android-build)                                           | EAS credentials (not a GitHub secret file) | upload key only; Play App Signing holds the app signing key                      |
| App Store Connect API key (.p8)                     | ios-submit                                                            | `ASC_API_KEY`                              | App Manager key restricted to this app; store the raw .p8 contents in the secret |
| App Store Connect key id                            | ios-submit                                                            | `ASC_API_KEY_ID`                           | identifier only, not secret-grade but kept as a secret                           |
| App Store Connect issuer id                         | ios-submit                                                            | `ASC_API_ISSUER_ID`                        | issuer UUID                                                                      |
| App Store Connect app id                            | ios-submit                                                            | repository variable `ASC_APP_ID`           | numeric app id, not a secret                                                     |
| Apple Team ID                                       | EAS signing                                                           | EAS credentials                            | team id, not a secret                                                            |
| iOS distribution certificate + provisioning profile | EAS signing                                                           | EAS credentials (never a git file)         | distribution only; revoke on staff change                                        |
| Build status webhook                                | notify                                                                | `MOBILE_NOTIFY_WEBHOOK`                    | post-only incoming webhook                                                       |

Repository/org variables: `ASC_APP_ID` (not secret).
Repository/org secrets: `EXPO_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `ASC_API_KEY`, `ASC_API_KEY_ID`,
`ASC_API_ISSUER_ID`, `MOBILE_NOTIFY_WEBHOOK`. All are owner-supplied; until they exist the dependent jobs fail
cleanly with `::error title=Missing credential::<name>...`.

## Least privilege and handling

- Secrets live only in GitHub Actions secrets, EAS credentials or the approved secret store; never in git, never in
  `eas.json`, `app.config.ts` or any `EXPO_PUBLIC_*` value (these ship inside the binary).
- Rotate on staff change; revoke Apple keys and Play service accounts when a collaborator leaves.
- `apps/mobile/scripts/scan-secrets.mjs` runs in the verify job. It fails the build on a keystore, `.p8`, `.p12`,
  `.mobileprovision`, `.cer`, `.key` or `.pem` file under `apps/mobile` (even if git-ignored), and on token
  literals such as private-key blocks, Play service-account JSON, Expo tokens or App Store Connect key material.
- The verify job also runs `apps/mobile/scripts/check-advisory-allowlist.mjs` (blocking high/critical mobile
  production advisories outside `apps/mobile/security-allowlist.json`).

## Dependency advisory allowlist (#233)

`apps/mobile/security-allowlist.json` is the explicit, reviewed allowlist of known high/critical advisories in the
mobile production dependency tree that need an Expo SDK upgrade. Each entry records the GHSA id, package, severity,
affected range, advisory URL, reason, owner and review date. The upgrade path and owner are recorded in the file
header. A new high/critical advisory fails the verify gate until it is fixed or added to this file with a reason and
review date.
