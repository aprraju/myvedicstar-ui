# ADR-0001: Package the web app with Capacitor for Android and iOS

- Status: accepted
- Date: 2026-12-24
- Approved by: product owner

## Context

The mobile app was a separate React Native (Expo) user interface. Every feature was built and tested twice, features were
missing or behind, and the design differed from the responsive web app, which already works on phones and tablets.

## Decision

The Android and iOS apps contain the production build of `apps/web`, packaged with Capacitor. The web app is the only
source of UI, styling and behaviour. `apps/mobile` holds the native projects, packaging and release scripts, no screens.

What an app needs and a browser does not is in `apps/web/src/shared/native`. It is loaded on demand only inside the app:

| Need         | How                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------- |
| Sign-in      | The Entra page opens in the system browser and returns through `myvedicstar://auth/callback` |
| Tokens       | iOS Keychain / Android Keystore, this device only, never web storage                         |
| API requests | The phone's HTTP stack, so the API and gateway need no CORS change                           |
| PDF reports  | Written to the app's cache, then the phone's viewer or share sheet                           |
| Back, bars   | Back closes a dialog, goes back, then leaves the app; system bar colours follow the theme    |

## Standards affected

`frontend-standards.md` names React Native with Expo for mobile. This is an approved deviation. EAS Build and Submit are
still used for signing, versions and store delivery.

## Alternatives considered

- **Keep the native screens and close each gap:** keeps the duplicate work. Rejected by the owner.
- **Load the live website in the app:** updates at once, but does not open offline and is likely to be refused under
  Apple guideline 4.2.

## Consequences

- A web change reaches phones with the next app build, not when the website is deployed.
- Web changes run the mobile checks too, including an Android emulator test of every page.
- The native projects are committed. Capacitor upgrades change them.
- Apple may still question an app that resembles a website. Native sign-in, sharing and offline start reduce that risk.
- `@aparajita/capacitor-secure-storage` is maintained by the community. It is behind one function (`secureStore`).

## Migration and rollback

The app keeps its ID, signing key, sign-in client and version sequence, so it installs over the previous version. People
sign in once more, because the previous app stored its session differently. To roll back, revert the commit on `main` and
build again: the app-only code is additive, so the website is not affected either way.
