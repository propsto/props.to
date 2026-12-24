# e2e

Playwright suites for `apps/app` (`e2e/app`) and `apps/auth` (`e2e/auth`), run in CI against preview deploys.

- Spec files run in parallel on one seeded database, and `mode: "serial"` only orders tests inside a file. Do not assert exact totals over seeded accounts, and do not depend on a row another spec changes.
- A test that changes a seeded organization's settings, values or members restores them in `finally`, and the change itself is inside the `try`. Prefer rows the test creates with a unique name.
- A seeded user with missing onboarding fields lands on `/welcome` after sign-in.
- Set up what the UI cannot create with `e2e/auth/utils/db.ts` (postgres.js). Do not import `@propsto/data`, it fails in the Playwright runner. Skip with `hasDbUrl` when there is no `DATABASE_URL`.
- Changing what a denied user sees means updating the specs that assert it.
