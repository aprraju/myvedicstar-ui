# Mobile Application Development and CI/CD — Requirements

> The apps have since moved from Expo screens to the packaged web app:
> [ADR-0001](../architecture/adr/0001-capacitor-mobile-apps.md). References to Expo screens below are historical.

Source: owner-pasted spec, 2026-12-23 01:56 CST (verbatim summary in /home/raju/.openclaw/workspace/reports/mobile-cicd-requirements.md).
Status: DRAFT product requirements, filed as GitHub stories in aprraju/myvedicstar-ui. Not approved for implementation of production release steps.

## Context

The repository already has a mobile baseline: `apps/mobile` (Expo/React Native/TypeScript), `apps/mobile/eas.json`
(development, preview, production profiles with remote appVersionSource) and `.github/workflows/mobile.yml`
(verify: npm ci, lint, typecheck, Jest tests, report-only dependency audit, expo export; eas-build:
workflow_dispatch only, profile preview/production, platform all/android/ios). `docs/deployment/android.md` and
`docs/deployment/ios.md` document local and EAS builds and state that store submission follows an approved release
process.

This story set covers the gaps between that baseline and the owner requirements: automated CD, artifact publishing,
versioning, notifications, approval gates, signed AAB submission to Play tracks, TestFlight and App Store submission
automation, secrets and permissions management, and release/recovery documentation. It does not assume greenfield.

## Goals

- Android and iOS CI runs on relevant PRs and branches, with lint, typecheck, unit tests, security checks and
  platform artifacts.
- CD: Play internal/closed/open/production tracks with EAS Submit, staged rollout and manual approval before
  production; iOS TestFlight and App Store submission with documented manual steps and manual approval before release.
- Least-privilege access and secrets stored outside git; setup, approval, failure recovery and rollback documented.
- No negative impact to the web app or its deployment pipeline.

## Success criteria

- A mobile-only PR runs verify and produces build-ready artifacts for both platforms with independent platform runs.
- A production release requires an explicit recorded approval before any production track or App Store release action.
- No credential, key, certificate or provisioning profile is committed; a permissions checklist exists and maps each
  secret to its consumer.
- Rollback and failure recovery steps are documented and tested at least in a non-production rehearsal.

## Non-goals

- Changing web app build/deploy behavior.
- Store review outcome or approval timing (external to the repository).
- Paid services or purchases beyond the owner-provided accounts and credentials listed as prerequisites.

## Outstanding prerequisite blockers (owner)

These block any production signing, store submission or credential-gated CI/CD work; they are not assumptions:

1. Expo organization/project and CI/CD token (`EXPO_TOKEN`).
2. Google Play Console developer account and registered app.
3. Google Cloud service account with Play Developer API access.
4. Play testing-track and production release permissions.
5. Android package id, upload keystore and Play App Signing.
6. Apple Developer Program membership.
7. App Store Connect app and Bundle ID with App Manager/Developer access.
8. App Store Connect API key, key id and issuer id.
9. Apple Team ID, distribution certificate and provisioning profile.

## Decision log

- 2026-12-23: owner requested stories and CI/CD scope; baseline verified in repo (apps/mobile, eas.json,
  mobile.yml) — stories describe gaps only.
