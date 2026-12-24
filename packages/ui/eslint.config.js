import base from "@propsto/config/eslint/react-internal.js";

export default [
  ...base,
  {
    files: ["atoms/index.ts", "molecules/index.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ExportAllDeclaration",
          message:
            "Name the exports: `export *` ships every client component to each page that imports one.",
        },
      ],
    },
  },
];
