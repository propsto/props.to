import { join } from "path";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  // Server components render in tests with the automatic JSX runtime, as in Next
  esbuild: { jsx: "automatic" },
  test: {
    exclude: [...configDefaults.exclude, "**/e2e/**"],
  },
  resolve: {
    alias: {
      "~/": join(__dirname, "./src/"),
      "@/": join(__dirname, "./src/"),
    },
  },
});
