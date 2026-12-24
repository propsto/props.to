import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";

const SRC = join(__dirname, "..");

function parse(file: string): ts.SourceFile {
  const text = readFileSync(join(SRC, file), "utf8");
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

const files = (readdirSync(SRC, { recursive: true }) as string[]).filter(
  f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
);

// Ids a client can send: parameters, and properties of an object parameter
// whose type is written in the same file
const ID = /^(id|\w+Ids?)$/;

function idsOf(fn: ts.FunctionDeclaration, source: ts.SourceFile): string[] {
  const membersOf = (type?: ts.TypeNode): readonly ts.TypeElement[] => {
    if (!type) return [];
    if (ts.isTypeLiteralNode(type)) return type.members;
    if (!ts.isTypeReferenceNode(type)) return [];
    const name = type.typeName.getText(source);
    for (const s of source.statements) {
      if (ts.isInterfaceDeclaration(s) && s.name.text === name)
        return s.members;
      if (ts.isTypeAliasDeclaration(s) && s.name.text === name)
        return membersOf(s.type);
    }
    return [];
  };
  return fn.parameters
    .flatMap(p => [
      p.name.getText(source),
      ...membersOf(p.type).map(m => m.name?.getText(source) ?? ""),
    ])
    .filter(name => ID.test(name));
}

function uncheckedIds(source: ts.SourceFile): string[] {
  const functions = source.statements.filter(ts.isFunctionDeclaration);
  const isExported = (fn: ts.FunctionDeclaration): boolean =>
    Boolean(fn.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword));
  const helpers = functions.filter(fn => !isExported(fn));

  return functions.filter(isExported).flatMap(fn => {
    const own = fn.body?.getText(source) ?? "";
    // A check may sit in a helper of the same file that the action calls
    const body = [
      own,
      ...helpers
        .filter(h => h.name && new RegExp(`\\b${h.name.text}\\(`).test(own))
        .map(h => h.body?.getText(source) ?? ""),
    ].join("\n");
    // A zod schema checks the whole input
    if (/\.safeParse\(/.test(body)) return [];
    return idsOf(fn, source)
      .filter(
        id =>
          // `removeUserIds` as is, or renamed: `addUserIds: addUsers = []`
          ![id, new RegExp(`\\b${id}: (\\w+)`).exec(body)?.[1] ?? id].some(
            name =>
              new RegExp(
                `\\b(isId|isOptionalId|isIdList|test)\\((\\w+\\.)?${name}\\)`,
              ).test(body),
          ),
      )
      .map(id => `${source.fileName}: ${fn.name?.text}(${id})`);
  });
}

it("server actions check that every id from the client is a string", () => {
  const actions = files
    .map(parse)
    .filter(source => /^["']use server["']/.test(source.text));
  expect(actions.length).toBeGreaterThan(0);
  expect(
    actions.flatMap(uncheckedIds),
    "check it with isId, isOptionalId or isIdList from @/lib/is-id: an object like { not: '' } becomes a Prisma filter",
  ).toEqual([]);
});

// `result.success ? x : []` and `result.data ?? []`: a failed read looks empty
function emptyFallbacks(source: ts.SourceFile): string[] {
  const found: string[] = [];
  const isEmpty = (node: ts.Expression): boolean =>
    ["[]", "{}", "0"].includes(node.getText(source));
  const visit = (node: ts.Node): void => {
    const hidesFailure =
      (ts.isConditionalExpression(node) &&
        /\.success\b/.test(node.condition.getText(source)) &&
        isEmpty(node.whenFalse)) ||
      (ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken &&
        /\.data$/.test(node.left.getText(source)) &&
        isEmpty(node.right));
    if (hidesFailure) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${source.fileName}:${line + 1}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

it("a failed read is never shown as an empty list", () => {
  expect(files.length).toBeGreaterThan(0);
  expect(
    files.map(parse).flatMap(emptyFallbacks),
    "use mustLoad(result), or loadOr(result, fallback) for an extra the page can do without (@/lib/repo-result)",
  ).toEqual([]);
});
