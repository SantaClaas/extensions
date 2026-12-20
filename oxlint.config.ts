import configuration from "@claas.dev/configuration/oxlint";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [configuration],
  env: { browser: true, node: true },
  ignorePatterns: ["**/dist/**"],
  overrides: [
    {
      files: ["**/*.js"],
      rules: {
        // In checked JS files, `typescript/consistent-return` requires `return undefined` for
        // `@returns {T | undefined}`, while syntax-only `unicorn/no-useless-undefined` only skips
        // TypeScript return-type annotations.
        "unicorn/no-useless-undefined": "off",
      },
    },
  ],
});
