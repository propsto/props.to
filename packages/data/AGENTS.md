# packages/data

Prisma schema, migrations, and the repo functions that are the only way to the database.

## Repo functions

- Shape: `try { logger(...); return handleSuccess(...) } catch (e) { return handleError(e) }`, exported from `repos/index.ts`. Reference: `repos/org-value.ts`.
- A write by id takes the owner too (`organizationId` or `userId`) and matches on it in the `where`. `repos/write-scope.test.ts` checks the parameter; matching on it is on you.
- An id that points at another row (template, value, parent group) is checked against the same organization before it is saved.
- `handleError` returns the message of a plain `Error` to the user, so `throw new Error(...)` in a repo is user-facing copy.
- List functions default to `take: 20`, 50 or 100. Put every filter in the `where`, not on the returned array, and use `count` or `total` for numbers. An export that hits a limit fails, it does not return a shorter file.
- Anything a signed-out visitor can reach respects `profileVisibility` and group visibility for every person it returns, also inside nested lists.
- Feedback has a person (`userId`), an entity (`entityId`) or a team (`groupId` with neither) as recipient. A query about people filters on `userId`, not only on `entityId: null`.
- Managed links (`isManaged`) are templates owned by the organization. Leave them out of anything about a person's links.
- Workspace domains are compared trimmed and lowercased. `User.hostedDomain` is stored as Google sent it.

## Entry points

- `repos/index.ts`: queries. `index.ts`: other server code. `shared.ts`: types, enums and pure rules that client components may import, so it never imports `db`, a repo or the server env. Add an enum there when an app needs its values.

## Concurrency

Check and write in one `$transaction`, with the row locked (`FOR UPDATE`) or a unique constraint, when two requests can both pass the check: caps, "create if missing", archiving something that is being used. Writes that only make sense together, such as using a token and changing the password, go in one transaction. Postgres treats NULLs as distinct in a unique key.

## Migrations

- Create them with `pnpm --filter @propsto/data db-migrate`. Merging one to `main` runs it against production, followed by `db-bootstrap`.
- `bootstrap.ts` runs again and again on production data, so it must be idempotent. Previews are reseeded with `seed.ts`, so seeded users need a fixed id in `SEED_IDS` to keep their sessions.

## Tests

- `test/*.test.ts` run against a real Postgres, in a separate `<name>_test` database that is emptied before each test. Build rows with `test/fixtures.ts`.
- A query with exclusions (status, anonymous, other organization, advice) needs a test with a row for each excluded case, so removing the condition fails.
- The pre-commit hook skips this package. Run `pnpm --filter @propsto/data test` yourself; CI does.
