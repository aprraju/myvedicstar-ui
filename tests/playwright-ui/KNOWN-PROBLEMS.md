# Known problems in the web app

Found by these tests and not fixed here, because this project does not change the app. A test names the problem it expects, fails on any other problem, and fails when the known one is fixed. Then remove the entry and the exception.

| ID   | Problem                                                                                                                                                                                     | Where                                                                                 | Test                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------- |
| UI-1 | The label of a Panchang period that has passed is too faint for WCAG 2.2 AA (contrast)                                                                                                      | Wide layout, `DashboardPage.module.css`, `.listItem[data-state='past']` with `.badge` | `smoke.spec.ts`           |
| UI-2 | The report preview inside the page stays empty in Safari's engine: the PDF inherits the page's `frame-ancestors 'none'`. Download works. Seen in Playwright's WebKit; confirm on a real Mac | `apps/web/security/headers.ts`, `KundaliReports.tsx`                                  | `kundali-reports.spec.ts` |

Not testable yet: comparing two profiles (compatibility). The API client supports it, but no page shows it.
