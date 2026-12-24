# Android

The app contains the web app as it was when the app was built. Website deployments and app releases are independent: a web
change reaches phones only with a new app build.

## Local development

Prerequisites: Node 24, Android Studio (SDK, emulator), JDK 21, `ANDROID_HOME` set.

```bash
npm ci
npm run mobile:android       # Package the web app, build and start it on an emulator
```

It uses the local API at `http://10.0.2.2:5275`. For the shared API on port 5289, run the VS Code task **mobile: Android
emulator**, or set `MOBILE_API_BASE_URL=http://10.0.2.2:5289/api/v1`. Inspect the running app at `chrome://inspect`.

For everyday work use the website (`npm run web`) at a phone size; it is the same interface.

## Builds (EAS)

Profiles are in `apps/mobile/eas.json`; see [environments.md](environments.md) for what each one connects to.

| Profile          | Output               | Use                                          |
| ---------------- | -------------------- | -------------------------------------------- |
| `development`    | APK                  | Emulator, local API                          |
| `preview`        | AAB, signed for Play | QA through Play internal testing             |
| `preview-device` | APK                  | QA by direct install, without a Play account |
| `production`     | AAB, signed for Play | Tester tracks and production                 |
| `production-apk` | APK, production API  | Direct install on a phone, without Play      |

Normally built by the pipeline below. From a terminal, for example
`npx eas-cli build --platform android --profile preview-device`. A manual `eas submit` always targets internal testing.

Signing: EAS keeps the upload keystore; Play App Signing holds the app signing key. **Never commit keystores**
(`*.jks`, `*.keystore` are git-ignored).

## Device coverage

| Class                   | Emulator (AVD)                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| Small / large phone     | Pixel 4a, Pixel 8 Pro                                                                                    |
| Tablet                  | Pixel Tablet (portrait + landscape)                                                                      |
| Foldable                | "7.6" Fold-in with outer display" AVD and Pixel Fold — test folded, unfolded, and fold/unfold at runtime |
| Freeform / split-screen | Resizable emulator; multi-window                                                                         |

## Emulator test

Pull requests run `apps/mobile/smoke/android-smoke.ts` on an emulator: the packaged app against test data. The
`android-screenshots` artifact on the run shows every page. To run it yourself, see the top of that file.

## Pipeline

Actions → **Mobile Android** → Run workflow. It runs separately from iOS and from the web pipeline.

| Input     | Values                                                                               |
| --------- | ------------------------------------------------------------------------------------ |
| `profile` | `development`, `preview` (default), `preview-device`, `production`, `production-apk` |
| `submit`  | `none` (default), `internal`, `closed`, `open`, `production`                         |
| `rollout` | Percentage of users, production track only (default 10)                              |

1. **check** validates the request before any EAS quota is used: allowed profile and track, and that
   the production approval gate really exists.
2. **verify** is the same as pull request CI: lint, types, tests, dependency and secret gates, packaging.
3. **build** runs on EAS and publishes `mobile-android-<profile>-<version>-<versionCode>` on the run (30 days; 90 for
   production). The repository is public, so anyone signed in to GitHub can download run artifacts.
4. **submit** sends exactly that build to the Play track through EAS Submit.
5. **report** writes the release record (version, requester, approver, results) and posts to `MOBILE_NOTIFY_WEBHOOK`.

| `submit`     | Play track (API name)    | Profiles                | Approval before submitting |
| ------------ | ------------------------ | ----------------------- | -------------------------- |
| `internal`   | Internal testing         | `preview`, `production` | no                         |
| `closed`     | Closed testing (`alpha`) | `production`            | no                         |
| `open`       | Open testing (`beta`)    | `production`            | no                         |
| `production` | Production, staged       | `production`            | yes                        |

Every `production` and `production-apk` build also needs approval before it is built, and must run from `main`.

To install `production-apk` on a phone, first remove any other My Vedic Star build: they share the `myvedicstar://` link that
returns from sign-in, and a copy from Google Play has a different signature.

**Automatic previews:** set the repository variable `MOBILE_AUTO_PREVIEW` to `true` to send a preview build to internal
testing on every relevant push to `main`. It is off by default because each one uses EAS build quota.

## Versions

- `versionName` is `major.minor` from `apps/mobile/package.json` plus the commit count, e.g. `0.1.312`. The same commit
  gives the same version on both platforms. To start a new series, change `version` in that file.
- `versionCode` is kept and incremented by EAS (`appVersionSource: remote`).

## Release

1. Run with `profile=production`, `submit=internal` (or `closed` / `open`) and approve the build. Testers verify it.
2. In Play Console **promote that release** to production with a staged percentage. This ships the binary that was
   tested. Play refuses to accept the same versionCode twice, so the workflow cannot promote it.
   Alternatively run with `submit=production`: it builds again from `main` and submits with `rollout`.
3. Watch crashes and ANRs in Android vitals, then raise the percentage in Play Console.

The first production release cannot be staged: use `rollout=100`.

## Approval

GitHub environment `mobile-production` holds the job until a required reviewer approves. A rejection stops the run with
nothing built or submitted. If the environment has no reviewer, **check** fails.

## Failure recovery

| Failure                       | Action                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| "Release request" error       | The message names the input or variable to fix. Nothing was built.                        |
| Missing or expired credential | Fix it, then **Re-run failed jobs**: the finished build is reused.                        |
| EAS build fails               | No store effect. Read the EAS log, fix, run again.                                        |
| "versionCode already used"    | That build is already on Play. Promote it in Play Console, or run again for a new number. |
| Google rejects the release    | Fix the app or listing and release a new build.                                           |

## Rollback

Installed apps cannot be downgraded.

1. Play Console → Production → **Halt rollout**: no further users get the release.
2. Revert the change on `main` and release again. The new build gets a higher versionCode, as Play requires.
3. Set its rollout to 100% once it is confirmed.

## Store account setup (owner, once)

1. Create a Google Play Console developer account. Personal accounts created after November 2023 must run a closed test
   with at least 12 testers for 14 days before Google allows production.
2. Create the app **My Vedic Star** (`com.myvedicstar.app`), and a second one for QA (`com.myvedicstar.app.staging`) if
   preview builds go through Play. Complete the store listing, content rating, data safety form (the app uses location)
   and privacy policy.
3. Create the upload keystore in EAS. Pipelines cannot do this: `cd apps/mobile && npx eas-cli credentials -p android`.
4. **Upload the first AAB by hand** in Play Console → Internal testing and accept Play App Signing. Google's API rejects
   uploads until an app has one. Download the AAB from the workflow run.
5. In Google Cloud create a service account, enable the **Google Play Android Developer API** and create a JSON key. In
   Play Console → Users and permissions invite the service account's address for these apps only, with the permissions in
   [secrets-and-permissions.md](secrets-and-permissions.md).
