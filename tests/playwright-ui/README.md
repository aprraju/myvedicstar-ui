# Browser tests

Playwright tests for the web app: page and component objects, the journeys the existing suite did not cover, three browser engines, phone, tablet and landscape. They also run the suite in `apps/web/e2e` where it is, so one command gives one report. Everything runs against a local production build with a simulated backend. Nothing calls a live API.

## Run

From the repository root, once: `npm ci`, then `npx playwright install chromium firefox webkit`. On Linux the browsers may need system libraries: `sudo npx playwright install-deps`.

```
cd tests/playwright-ui
npm run test:ui         # everything
npm run test:smoke      # every main page opens, on all browsers and sizes
npm run test:journeys   # the journeys in specs/
npm run test:existing   # only the suite in apps/web/e2e
npm run report          # open the last HTML report
npm run typecheck
```

Port 4173 must be free, or already serve a fresh `npm run web:build`: a running preview is reused, so rebuild after changing the app.

`QA_WORKERS` sets how many browsers run at once (4 by default). On a busy machine a higher number makes layout tests fail for lack of time.

Results are in `playwright-report/` (HTML) and `test-results/` (JSON, JUnit, traces of failures). They are not committed.

## Structure

| Folder                  | Holds                                                                 |
| ----------------------- | --------------------------------------------------------------------- |
| `specs/`                | Journeys                                                              |
| `pages/`, `components/` | Page and component objects: how to find and use things, no assertions |
| `support/`              | Fixtures and simulated backends, built on those in `apps/web/e2e`     |

## Rules

- **Not an npm workspace.** It uses the packages the root already installs. A workspace would change `package-lock.json`, and that redeploys the web app and can start the Android and iOS builds.
- `desktop-chromium` and `mobile-chromium` must keep their names: tests in `apps/web/e2e` skip themselves by project name.
- Retries are off. Find the cause of an unstable test instead.
- Problems found in the app are in [KNOWN-PROBLEMS.md](KNOWN-PROBLEMS.md).
- GitHub runs the format and lint checks on this folder only when a pull request also changes a path listed in `web.yml`. Run `npm run format:check`, `npm run lint` and the type check before pushing.
