# Mobile architecture

The Android and iOS apps are the web app (`apps/web`), packaged with **Capacitor 9**. There is one user interface: pages,
CSS, themes, text and behaviour come from the web code. Decision and alternatives:
[ADR-0001](adr/0001-capacitor-mobile-apps.md).

## Structure

```text
apps/web/src/shared/native/   app-only code, loaded on demand when Capacitor is present
  platform.ts                 is this the app?
  native-app.ts               start-up: requests, Back, links into the app, system bars, launch screen
  native-fetch.ts             requests to other hosts through the phone's HTTP stack
  native-sign-in.ts           system browser and secure storage for the web sign-in client
  native-files.ts             open and share PDF reports
apps/mobile/
  capacitor.config.ts         app ID, name, launch screen
  android/  apple/            native projects (committed); ios is a link to apple/App, where EAS looks
  app.json  eas.json          EAS project and build profiles
  scripts/build-app.ts        builds the web app, writes its configuration, copies it into the native projects
  scripts/prepare-release.mjs release rules, versions and app identity
  smoke/android-smoke.ts      emulator test of the packaged app
```

`www/` and the copies inside the native projects are generated and git-ignored.

## Adding a feature

Build it in `apps/web`. It is in the next app build with no mobile work. Use the browser API first. Add to
`shared/native` only when a web view lacks the capability, behind an interface on `services` or the auth client.

Things a web view does not do: downloads, `window.print()`, opening new windows of the app itself. External links open in the
phone's browser.

## Configuration

`scripts/build-app.ts` writes the app's `config.json`, validated by the same schema as the website's
(`@myvedicstar/config`). Inputs: `MOBILE_ENVIRONMENT`, `MOBILE_API_BASE_URL`, `MOBILE_AUTH_CONFIG`; see
[environments](../deployment/environments.md). The strict content security policy is added to the page as a meta tag.

## Testing

| Level                 | What                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| Web tests             | Every page and flow, at phone, tablet and desktop sizes                                                  |
| `native-app.spec.ts`  | The web build with a simulated phone: sign-in, secure storage, offline, Back, theme, reports             |
| `smoke:android`       | The real APK on an emulator: every page, requests, storage, links, Back, sharing; screenshots on the run |
| iOS simulator compile | The Xcode project builds. Needs no Apple account                                                         |
