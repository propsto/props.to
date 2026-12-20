"use strict";

// Libraries one of our packages wraps. Everyone else goes through the package,
// which is why it exists. Inner files of our own packages need no rule: each
// package.json lists its entry points in `exports` and nothing else resolves.
const prisma = {
  name: "@prisma/client",
  message:
    "Types, enums and pure rules: @propsto/data/shared. Queries: a repo function from @propsto/data/repos.",
};
const ui = "Use the component from @propsto/ui/atoms or molecules.";
const email = "Use a send*Email function from @propsto/email.";

const restrict = (paths, patterns = []) => ({
  "no-restricted-imports": ["error", { paths, patterns }],
  // The rule above does not see `await import()`
  "no-restricted-syntax": [
    "error",
    ...paths.map(({ name, message }) => ({
      selector: `ImportExpression[source.value="${name}"]`,
      message,
    })),
  ],
});

module.exports = {
  packageRules: restrict([prisma]),
  appRules: restrict(
    [
      prisma,
      { name: "sonner", message: ui },
      { name: "vaul", message: ui },
      { name: "cmdk", message: ui },
      { name: "resend", message: email },
      { name: "nodemailer", message: email },
      { name: "debug", message: "Use createLogger from @propsto/logger." },
    ],
    [{ group: ["@radix-ui/*"], message: ui }],
  ),
};
