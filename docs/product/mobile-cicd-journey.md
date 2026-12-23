# Mobile CI/CD — User Journey Map

Persona: developer on myvedicstar-ui (CI/CD consumer) and product owner (release approver).

## Journey 1 — Feature PR (developer)

1. Developer opens a PR touching `apps/mobile/**` or shared packages.
2. CI runs verify (lint, typecheck, unit tests, security checks) and reports status on the PR.
3. Developer can dispatch an independent Android or iOS build; artifacts are published and the run is visible.
4. Failure is diagnosable from the run log; fix and re-push starts a fresh run.
5. Merge is allowed only with the required checks green.

## Journey 2 — Preview build to testers (QA/developer)

1. Developer dispatches a preview build for Android or iOS.
2. Android preview reaches the Play internal testing track; iOS preview reaches TestFlight.
3. Tester installs and verifies; feedback returns to the PR/story.

## Journey 3 — Production release (owner)

1. Developer prepares a production build (signed AAB / IPA) with version and build number set automatically.
2. Release gate requires explicit manual approval recorded before any production rollout.
3. Android: staged rollout on the Play track; iOS: App Store submission (automated where supported, manual Apple
   steps documented).
4. Owner monitors rollout; rollback/failure recovery steps are followed if an issue is found.

## Journey 4 — Prerequisite setup (owner)

1. Owner supplies Expo org/project, Play Console, GCP service account, Android keystore, Apple Developer and App Store
   Connect credentials.
2. Credentials are stored as GitHub Actions secrets / EAS credentials / approved secret store; never committed.
3. Permissions checklist is completed and verified before production release work starts.
