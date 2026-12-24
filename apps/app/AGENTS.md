# apps/app

The signed-in product, plus the public profile and feedback pages in `src/app/(public)/[...slug]`.

## Access checks

| Code                                      | Guard                                                                                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Page under `org/[orgSlug]/admin`          | `await requireOrgAdmin(orgSlug)` (`src/server/require-org-admin.ts`) before any data fetch                                        |
| Server action under `org/[orgSlug]/admin` | body inside `withOrgAdmin(orgSlug, async ({ org, audit }) => ...)`, returning `ok()` or `fail()` (`src/server/with-org-admin.ts`) |
| Route handler under `org/[orgSlug]/admin` | `verifyOrgAdminAccess`, then 404                                                                                                  |
| Conversations about a member              | `getConversationAccess`, and `redactConversation` before passing one to a client component (`src/server/conversation-access.ts`)  |
| Feedback read by a lead                   | `getLeadFeedbackAccess`, then 404 (`src/server/lead-feedback-access.ts`)                                                          |
| The signed-in person's own rows           | `auth()` from `@/server/auth.server`, and pass the session user id to the repo                                                    |

- A `notFound()` or `redirect()` in a layout does not stop its child pages from rendering and streaming data. Each page guards itself.
- Use the organization id the guard returns. Never one sent by the client.
- Reference for a new admin page with actions: `org/[orgSlug]/admin/values`.

## Feedback and links

- Whether a prop is anonymous is `feedback.visibility === "ANONYMOUS"`. A missing submitter is not the same: deleting the giver's account clears it. `feedbackType` says nothing about anonymity.
- Never send the identity of an anonymous giver, or anything that narrows it down (relationship, project, exact time, order), to the recipient or an admin.
- An `isActive` link can still be expired or at `maxResponses`. Check all three before offering it.
- Who may give feedback and what the form must disclose is decided in `src/lib/feedback-policy.ts`, used by both the page and the submit action. Change it there.
- What the giver was told is recorded when they submit. Do not derive it later from current settings.

## Reuse

| Need                                | Use                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------ |
| Ids sent to a server action         | `isId`, `isOptionalId`, `isIdList` in `src/lib/is-id.ts`                                   |
| Data of a repo read                 | `mustLoad` (error page on failure) or `loadOr` (hide an extra) in `src/lib/repo-result.ts` |
| Link name and slug input            | `cleanLinkInput` in `src/lib/link-input.ts`                                                |
| Public URL of a link                | `publicLinkPath` in `src/lib/public-link-path.ts`                                          |
| Which layers an org has on          | `getOrgLayers` in `src/lib/org-layers.ts`                                                  |
| Template fields and answers         | `src/lib/template-fields.ts`                                                               |
| Conversation stage and status names | `src/lib/conversation-labels.ts`                                                           |
| Empty list                          | `src/app/_components/empty-state.tsx`                                                      |
| Paging                              | `Pager` and `parsePage` in `src/app/_components/pager.tsx`                                 |

## Details reviews keep catching

- Start independent queries together with `Promise.all`; do not await one before starting the next.
- A date without a time is stored as UTC midnight: format it in UTC. Do not format dates with the default locale or time zone in a client component, the server renders it differently.
- `navigator.clipboard` is missing outside HTTPS and localhost (the `props.local` setup). Handle that case, as `links/client/copy-message.tsx` does.
