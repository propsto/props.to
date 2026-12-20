# AGENTS.md

Props.to: people collect feedback ("props") on a link they keep across jobs, and organizations run feedback on top of it. This file guides coding agents; each `CLAUDE.md` only imports the `AGENTS.md` beside it, so edit `AGENTS.md`.

## Read before changing

| Area                                                                     | Read                                               |
| ------------------------------------------------------------------------ | -------------------------------------------------- |
| Any feature, count, ranking, report, export, AI call or user-facing copy | `docs/product-principles.md` (rules and non-goals) |
| Values, levels, conversations                                            | `docs/feedback-layers-plan.md`                     |
| Groups, team links, client feedback                                      | `docs/team-feedback-plan.md`                       |
| `apps/app`, `apps/auth`, `packages/data`, `e2e`                          | the `AGENTS.md` in that folder                     |

## Hard rules

- Every server action, route handler and page checks the caller itself. Ids from the client are only trusted after matching them to the session user or the authorized organization.
- Server action arguments are runtime input whatever their TypeScript type says: check that an id is a string before it reaches a repo. An object such as `{ not: "" }` becomes a Prisma filter. In `apps/app` use `isId`, `isOptionalId` or `isIdList`.
- Repo functions and the `send*Email` functions return `{ success: false }`, they do not throw. Check `success` before reporting success, writing a log, or falling back to an empty list that reads as "none". In `apps/app` read with `mustLoad`, or `loadOr` for an extra the page can do without. A setting or policy that cannot be read refuses, it does not fall back to the default.
- Log with `createLogger` from `@propsto/logger`, which redacts tokens and secrets. `console.*` does not.

## Reuse before creating

Use a piece as is, then adapt it at the call site, then add an optional prop, then move it to `packages/ui`. Create a new one only after that, and say in the PR what you searched for.

Each package is the only source of what it provides. Import it through the entry points in its `package.json` `exports`; nothing else resolves. Need something that is not exported? Export it from the index, do not reach for the file.

| Need                                                                                       | Use                                                                         |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Button, card, dialog, form, input, textarea, select, table, tabs, switch, toast (`sonner`) | `@propsto/ui/atoms`. A new atom is exported by name in its index            |
| Composed pieces (submit button, field error, nav user)                                     | `@propsto/ui/molecules`                                                     |
| Status chip                                                                                | `Badge` from `@propsto/ui/atoms` (renders a `div`, so never inside a `<p>`) |
| Class names, UI hooks                                                                      | `cn` from `@propsto/ui/lib`, `@propsto/ui/hooks`                            |
| Prisma types and enums, conversation stages, slug and domain rules                         | `@propsto/data/shared`, safe in client components                           |
| Queries and writes                                                                         | `@propsto/data/repos`                                                       |
| Rate limits, password reset tokens, Auth.js adapter                                        | `@propsto/data`, server only                                                |
| Sending email                                                                              | `send*Email` from `@propsto/email`                                          |
| App URLs and secrets                                                                       | `constServer` from `@propsto/constants/server`, not `process.env`           |

## Build & Development Commands

```bash
# Install dependencies
pnpm install

# Development (runs all apps except email dev server)
pnpm dev

# Focused development
pnpm dev:app    # App + Auth + MailDev + Prisma Studio
pnpm dev:auth   # Auth + MailDev + Prisma Studio
pnpm dev:web    # Web marketing site only
pnpm dev:email  # Email template preview server

# Database
pnpm dev:setup  # Docker up + migrate + seed
pnpm dev:nuke   # Tear down Docker volumes
pnpm --filter @propsto/data db-migrate  # Create new migration
pnpm --filter @propsto/data db-studio   # Open Prisma Studio

# Build & Checks
pnpm build      # Build all apps/packages
pnpm health     # Lint + type-check workspace
pnpm lint
pnpm type-check
pnpm format     # Prettier with sorted imports

# Testing
pnpm test       # Vitest unit/integration tests
pnpm setup:e2e  # Install Playwright browsers (one-time)
pnpm e2e        # Run Playwright E2E suites
```

## Architecture Overview

### Monorepo Structure (Turborepo + pnpm)

**Apps** (Next.js 16 + React 19):

- `apps/app` - Main authenticated product experience (port 3000)
- `apps/auth` (`@propsto/auth-app`) - Auth.js identity/onboarding flows (port 3002)
- `apps/web` - Marketing site (port 3001)
- `apps/docs` - GitBook-backed documentation

**Packages**:

- `@propsto/data` - Prisma schema, migrations, database client, and repository layer
- `@propsto/constants` - Environment validation via `@t3-oss/env-core`, exports `constServer` and `constClient`
- `@propsto/email` - React Email templates, Resend/Nodemailer transport, MailDev for local dev
- `@propsto/ui` - Design system using shadcn/ui + Atomic Design (atoms/molecules)
- `@propsto/config` - Shared ESLint configs and TypeScript configs
- `@propsto/logger` - Structured logging helpers
- `@propsto/forms` - AI form generation (`generate.ts`), the only model call in the product
- `@propsto/auth` - Shared Auth.js config (`edge`, `server`), `post-auth-check` and the redirect allow-list, used by both `apps/auth` and `apps/app`

**E2E Testing**:

- `e2e/app` - Playwright tests for authenticated app
- `e2e/auth` - Playwright tests for sign-in/onboarding

### Key Patterns

**Database Access**:

- Prisma Client is instantiated only in `packages/data/db.ts`
- Repository functions live in `packages/data/repos/*.ts` and export typed operations
- `db` is not exported from `@propsto/data`: outside the package, go through a repo function. `@prisma/client` is a lint error everywhere else, also through `await import()`

**Environment Variables**:

- Defined and validated in `packages/constants/server.ts` (server) and `client.ts` (client)
- All env vars must pass Zod validation before app starts
- Key vars: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `PROPSTO_ENV`, `EMAIL_FROM`

**UI Components**:

- Atoms: Basic shadcn/ui primitives (`packages/ui/atoms/`)
- Molecules: Composed components (`packages/ui/molecules/`)
- Tailwind CSS 4 with config in `packages/ui/tailwind.config.mts`

**Auth**:

- Auth.js (next-auth beta) with Prisma adapter
- Supports email/password + Google OAuth
- Auth routes handled in `apps/auth`, shared session across subdomains via `PROPSTO_HOST`
- The NextAuth config lives in `packages/auth`; apps never import another app's source

### Local Development Options

Both options share one sign-in across the apps (cookies are not separated by port). See README "Local development options".

**Option A: Localhost (default in `.env.example`, no hosts file needed)**
`PROPSTO_HOST="localhost"` and the hostname vars set to `"localhost"`:

- `http://localhost:3000` - Product app
- `http://localhost:3002` - Auth app
- `http://localhost:3001` - Marketing site

**Option B: Custom domain with subdomains (production-like `.props.local` cookie domain)**
Use when changing cookie domain or redirect allow-list code. After running `sudo pnpm setup:hosts` and setting `PROPSTO_HOST="props.local"` plus the `*.props.local` hostnames:

- `http://app.props.local:3000` - Product app
- `http://auth.props.local:3002` - Auth app
- `http://props.local:3001` - Marketing site

**Shared services (both options):**

- `http://0.0.0.0:1080` - MailDev inbox
- `http://localhost:5555` - Prisma Studio

## Package Boundaries

- `exports` in each `package.json` blocks inner files in type-check, tests and builds
- `packages/config/eslint/package-owners.js` blocks the libraries a package wraps (`@prisma/client`, `sonner`, `@radix-ui/*`, `resend`, `debug`) and says what to use
- `packages/ui` indexes name every export. `export *` there made the app ship every client component to each page (129 KB to 239 KB of JS), so it is a lint error

## Testing Approach

- Unit/integration tests use Vitest
- E2E tests use Playwright with `start-server-and-test` to spin up apps
- E2E runs against built apps (`pnpm build` required first)
- `apps/app/src/server/admin-guards.test.ts` and `packages/data/repos/write-scope.test.ts` fail when an admin page, admin action or repo write skips its access check. `apps/app/src/server/action-input-guards.test.ts` fails when an action does not check an id, or a failed read is shown as an empty list. Fix the code; add an exception only with its reason
