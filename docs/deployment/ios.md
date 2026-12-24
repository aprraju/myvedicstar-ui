# iOS

The app contains the web app as it was when the app was built. See [android.md](android.md) for what that means.

## Local development

Prerequisites: macOS, Xcode (current), iOS simulators, Node 24.

```bash
npm ci
npm run mobile:ios       # Package the web app, build and start it on a simulator (API at http://localhost:5275)
```

Builds can also run on EAS from Windows/Linux — a Mac is only needed for local simulator work. The Xcode project uses
Swift Package Manager, not CocoaPods.

## Builds (EAS)

Profiles are in `apps/mobile/eas.json`; see [environments.md](environments.md) for what each one connects to.

| Profile          | Output                 | Use                                               |
| ---------------- | ---------------------- | ------------------------------------------------- |
| `development`    | Simulator app          | Simulator, local API; needs no Apple account      |
| `preview`        | IPA, App Store signing | QA through TestFlight                             |
| `preview-device` | IPA, ad hoc signing    | QA on devices registered with `eas device:create` |
| `production`     | IPA, App Store signing | TestFlight and App Store                          |

Signing: EAS keeps the distribution certificate and provisioning profiles. **Never commit** `.p12`, `.p8` or
`.mobileprovision` files (git-ignored).

## Configuration notes

- Bundle identifier per environment (`com.myvedicstar.app`, `.staging`, …) set by `scripts/prepare-release.mjs`.
- iPhone and iPad, all orientations, Split View and Stage Manager.
- `NSLocationWhenInUseUsageDescription` explains location use.
- Tokens in the Keychain, this device only.

## Device coverage

iPhone SE (small), iPhone 16/17 (standard), Pro Max (large), iPad (portrait/landscape, Split View), with Dynamic Type at
the largest accessibility sizes and VoiceOver.

## Checks

Pull requests compile the app for the simulator. The pages themselves are covered by the web tests and the Android
emulator test.

## Pipeline

Actions → **Mobile iOS** → Run workflow. The jobs, versions, automatic previews and approval work as described in
[android.md](android.md#pipeline); these are the differences.

| Input                   | Values                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------- |
| `submit`                | `none` (default), `testflight` (no approval to submit), `app-store` (approval, `production` profile only) |
| `release-notes`         | TestFlight "What to Test" and App Store "What's New". Leave empty for the first App Store version         |
| `release-automatically` | Release as soon as Apple approves. Off by default: release by hand in App Store Connect                   |

With `submit=app-store` there are three approvals in `mobile-production`: before the build, before the upload, and before
**app-review**. Install the TestFlight build before giving the last one. That job waits for Apple to process the build,
creates or updates the App Store version, attaches the build and submits it for App Review
(`apps/mobile/scripts/app-store-review.mjs`). It is safe to re-run.

## Manual Apple steps

Apple offers no supported automation for these, or they are decisions for the owner:

1. Accepting updated agreements (uploads fail until this is done) and renewing the membership.
2. The app record, privacy answers, age rating, and the first version's screenshots, description and keywords.
3. Replying to App Review questions in the Resolution Center.
4. External TestFlight groups: the first build of each version needs Beta App Review.
5. Phased release: turn it on for the version in App Store Connect before it is released.
6. Releasing an approved version, unless `release-automatically` was on.

The app declares that it uses only standard encryption (`ITSAppUsesNonExemptEncryption` in
`Info.plist`). Review that
if the app ever adds its own.

## Failure recovery

| Failure                              | Action                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| "Release request" error              | The message names the input or variable to fix. Nothing was built.                  |
| Missing or expired credential        | Fix it, then **Re-run failed jobs**: the finished build is reused.                  |
| Submit fails, build already uploaded | Apple accepts a build number once. Continue in App Store Connect, or run again.     |
| **app-review** fails                 | The message is Apple's reason, usually missing metadata. Fix it and re-run the job. |
| App Review rejects                   | Fix and release a new build; the unfinished App Store version is reused.            |

## Rollback

Installed apps cannot be downgraded, and Apple cannot restore an earlier version.

1. Pause the phased release (up to 30 days), or remove the app from sale if the problem is severe.
2. Revert the change on `main` and release again. For a serious fault request an expedited review from Apple.

## Store account setup (owner, once)

1. Enrol in the Apple Developer Program.
2. Register the Bundle ID `com.myvedicstar.app` and create its app in App Store Connect. Do the same for
   `com.myvedicstar.app.staging` if preview builds go through TestFlight.
3. Create an App Store Connect API key with the **App Manager** role and download the `.p8` (possible only once).
4. Create the distribution certificate and provisioning profiles in EAS. Pipelines cannot do this:
   `cd apps/mobile && npx eas-cli credentials -p ios`.
5. Add the secrets and variables in [secrets-and-permissions.md](secrets-and-permissions.md).
