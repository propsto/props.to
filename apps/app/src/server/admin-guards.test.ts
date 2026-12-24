import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// The admin layout's redirect does not stop a child page from rendering, and a
// server action is a public endpoint. Each page, action and route handler under
// org/[orgSlug]/admin checks the caller itself.
const ADMIN = join(__dirname, "../app/(dashboard)/org/[orgSlug]/admin");

// Guards itself inline with the same checks; move it to requireOrgAdmin when touched
const INLINE_GUARD = new Set(["audit/page.tsx"]);

// Reads no org data: any signed-in user may check a global slug, rate limited
const SESSION_ONLY = new Set([
  "settings/slug-actions.ts: checkSlugAvailability",
]);

const files = (readdirSync(ADMIN, { recursive: true }) as string[]).map(
  file => ({
    file,
    read: () => readFileSync(join(ADMIN, file), "utf8"),
  }),
);

it("every admin page awaits requireOrgAdmin", () => {
  const pages = files.filter(({ file }) => /(^|\/)page\.tsx$/.test(file));
  expect(pages.length).toBeGreaterThan(0);
  expect(
    pages
      .filter(({ file }) => !INLINE_GUARD.has(file))
      .filter(({ read }) => !/await requireOrgAdmin\(/.test(read()))
      .map(({ file }) => file),
    "await requireOrgAdmin(orgSlug) before any data fetch",
  ).toEqual([]);
});

it("every admin server action runs inside withOrgAdmin", () => {
  const actions = files
    .filter(({ file }) => /\.tsx?$/.test(file) && !/\.test\./.test(file))
    .map(({ file, read }) => ({ file, text: read() }))
    .filter(({ text }) => /^"use server"/.test(text))
    .flatMap(({ file, text }) =>
      text
        .split(/^export (?=async function)/m)
        .slice(1)
        .map(body => ({
          name: `${file}: ${/function (\w+)/.exec(body)?.[1]}`,
          body,
        })),
    );
  expect(actions.length).toBeGreaterThan(0);
  expect(
    actions
      .filter(({ name }) => !SESSION_ONLY.has(name))
      .filter(({ body }) => !/\bwithOrgAdmin(<[^(]*>)?\(/.test(body))
      .map(({ name }) => name),
    "wrap the body in withOrgAdmin(orgSlug, async ({ org }) => ...)",
  ).toEqual([]);
});

it("every admin route handler checks the admin membership", () => {
  const routes = files.filter(({ file }) => /(^|\/)route\.ts$/.test(file));
  expect(routes.length).toBeGreaterThan(0);
  expect(
    routes
      .filter(({ read }) => !/await verifyOrgAdminAccess\(/.test(read()))
      .map(({ file }) => file),
    "call verifyOrgAdminAccess(userId, orgSlug) and answer 404 without it",
  ).toEqual([]);
});
