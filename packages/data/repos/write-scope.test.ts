import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

// A repo function that writes by id must also take the owner of the row
// (organizationId, userId, ...) and match on it, or any caller that forgets a
// check can write another tenant's data (#201, #202).
const OWNER =
  /\b(organizationId|userId|ownerId|viewerId|submitterId|recipientId)\b/;
const WRITE = /\b(db|tx)\.\w+\.(update|updateMany|delete|deleteMany|upsert)\(/;
const ID = /\b(id|\w+Id)\b/;

// Accepted exceptions. Add one only with its reason.
const UNSCOPED = new Set([
  // The user is the owner; used by the Auth.js adapter and the auth flows
  "updateUser",
  "deleteUser",
  "unlinkAccount",
]);

function unscopedWrites(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  return source.statements.filter(ts.isFunctionDeclaration).flatMap(fn => {
    const exported = fn.modifiers?.some(
      m => m.kind === ts.SyntaxKind.ExportKeyword,
    );
    const params = fn.parameters.map(p => p.getText(source)).join(", ");
    const body = fn.body?.getText(source) ?? "";
    return exported &&
      ID.test(params) &&
      !OWNER.test(params) &&
      WRITE.test(body)
      ? [fn.name?.text ?? "default"]
      : [];
  });
}

it("repo writes by id take the owner too", () => {
  const found = readdirSync(__dirname)
    .filter(f => f.endsWith(".ts") && !f.endsWith(".test.ts"))
    .flatMap(f => unscopedWrites(f, readFileSync(join(__dirname, f), "utf8")));

  expect(found.length).toBeGreaterThan(0); // the scan still reads the repos
  expect(
    found.filter(name => !UNSCOPED.has(name)),
    "take organizationId or userId as a parameter and put it in the where, like updateOrgValue",
  ).toEqual([]);
});
